import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import User from "@models/userModel";
import Notification from "@models/notificationModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { checkRateLimit } from "@/src/lib/rate-limit";
import { badRequest, internalError, notFound, unauthorized } from "@/src/lib/response";

async function ensureFollowNotification(recipient: unknown, actor: unknown) {
  const now = new Date();
  await Notification.collection.updateOne(
    { recipient, actor, type: "follow" },
    { $setOnInsert: { recipient, actor, type: "follow", post: null, commentBody: "", read: false, createdAt: now, updatedAt: now } },
    { upsert: true }
  );
}

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return unauthorized();
    }

    await connect();
    const users = await User.find({})
      .select("username name age location image bio followers following adopted")
      .sort({ _id: -1 })
      .lean();

    const normalized = users.map((user) => ({
      _id: user._id.toString(),
      username: user.username,
      name: user.name || "",
      age: user.age || 0,
      location: user.location || "",
      image: user.image || "",
      bio: user.bio || "",
      isCurrentUser: user._id.toString() === currentUser._id.toString(),
      isFollowing: currentUser.following?.some((id: { toString(): string }) => id.toString() === user._id.toString()) || false,
      followersCount: user.followers?.length || 0,
      followingCount: user.following?.length || 0,
      adopted: Boolean(user.adopted),
    }));

    return NextResponse.json({ users: normalized });
  } catch (error) {
    return internalError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkRateLimit(request, { scope: "discover-follow", limit: 100, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { message: "Too many follow requests. Try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter) } }
      );
    }

    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return unauthorized();
    }

    const { targetId, follow } = await request.json();
    if (typeof targetId !== "string" || typeof follow !== "boolean") {
      return badRequest("Invalid follow request");
    }
    await connect();

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      return notFound("User not found");
    }
    if (targetUser._id.toString() === currentUser._id.toString()) {
      return badRequest("You cannot follow yourself");
    }

    const currentUserDoc = await User.findById(currentUser._id);
    if (!currentUserDoc) {
      return notFound("User not found");
    }

    const isFollowing = (currentUserDoc.following || []).some((id: string) => id.toString() === targetId);

    if (follow && !isFollowing) {
      currentUserDoc.following = currentUserDoc.following || [];
      targetUser.followers = targetUser.followers || [];
      currentUserDoc.following.push(targetUser._id);
      targetUser.followers.push(currentUserDoc._id);
      await Promise.all([currentUserDoc.save(), targetUser.save()]);
      await ensureFollowNotification(targetUser._id, currentUserDoc._id);
    } else if (follow && isFollowing) {
      await ensureFollowNotification(targetUser._id, currentUserDoc._id);
    } else if (!follow && isFollowing) {
      currentUserDoc.following = currentUserDoc.following || [];
      targetUser.followers = targetUser.followers || [];
      currentUserDoc.following = currentUserDoc.following.filter((id: string) => id.toString() !== targetId);
      targetUser.followers = targetUser.followers.filter((id: string) => id.toString() !== currentUserDoc._id.toString());
      await Notification.collection.deleteMany({ recipient: targetUser._id, actor: currentUserDoc._id, type: "follow" });
    }

    if (!follow || isFollowing) {
      await Promise.all([currentUserDoc.save(), targetUser.save()]);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return internalError(error);
  }
}
