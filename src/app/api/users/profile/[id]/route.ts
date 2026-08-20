import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import User from "@models/userModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { internalError, notFound, unauthorized } from "@/src/lib/response";

type SocialUser = { _id: { toString(): string }; username: string; name?: string; image?: string };

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return unauthorized();
    }

    const { id } = await params;
    await connect();
    const targetUser = await User.findById(id)
      .select("username name age location image bio followers following adopted")
      .populate("followers", "username name image")
      .populate("following", "username name image")
      .lean();

    if (!targetUser) {
      return notFound("User not found");
    }

    return NextResponse.json({
      user: {
        _id: targetUser._id,
        username: targetUser.username,
        name: targetUser.name || "",
        age: targetUser.age || 0,
        location: targetUser.location || "",
        image: targetUser.image || "",
        bio: targetUser.bio || "",
        adopted: Boolean(targetUser.adopted),
        followersCount: targetUser.followers?.length || 0,
        followingCount: targetUser.following?.length || 0,
        followers: ((targetUser.followers || []) as unknown as SocialUser[]).map((follower) => ({ _id: follower._id.toString(), username: follower.username, name: follower.name || "", image: follower.image || "" })),
        following: ((targetUser.following || []) as unknown as SocialUser[]).map((followed) => ({ _id: followed._id.toString(), username: followed.username, name: followed.name || "", image: followed.image || "" })),
        isFollowing: currentUser.following?.some((value) => value.toString() === targetUser._id.toString()) || false,
      },
    });
  } catch (error) {
    return internalError(error);
  }
}
