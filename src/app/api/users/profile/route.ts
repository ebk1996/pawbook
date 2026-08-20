import { NextRequest, NextResponse } from "next/server";
import User from "@models/userModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { badRequest, internalError, unauthorized } from "@/src/lib/response";
import { isLocalUploadUrl } from "@/src/lib/upload-validation";

type SocialUser = { _id: { toString(): string }; username: string; name?: string; image?: string };

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return unauthorized();
    }

    const populatedUser = await user.populate([
      { path: "followers", select: "username name image" },
      { path: "following", select: "username name image" },
    ]) as unknown as { followers: SocialUser[]; following: SocialUser[] };
    const adoptedDogs = await User.find({ adoptedBy: user._id, adopted: true })
      .select("username name image")
      .lean() as unknown as SocialUser[];

    return NextResponse.json({
      user: {
        _id: user._id.toString(),
        username: user.username,
        email: user.email,
        name: user.name || "",
        age: user.age || 0,
        location: user.location || "",
        image: user.image || "",
        bio: user.bio || "",
        followers: populatedUser.followers.map((follower) => ({ _id: follower._id.toString(), username: follower.username, name: follower.name || "", image: follower.image || "" })),
        following: populatedUser.following.map((followed) => ({ _id: followed._id.toString(), username: followed.username, name: followed.name || "", image: followed.image || "" })),
        adoptedDogs: adoptedDogs.map((dog) => ({ _id: dog._id.toString(), username: dog.username, name: dog.name || "", image: dog.image || "" })),
      },
    });
  } catch (error) {
    return internalError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return unauthorized();
    }

    const body = await request.json();
    const { name, age, location, image, bio } = body;

    if (image && !isLocalUploadUrl(String(image))) {
      return badRequest("Image must be a local /uploads/... URL");
    }

    user.name = String(name || "");
    user.age = Number(age || 0);
    user.location = String(location || "");
    user.image = image ? String(image) : user.image || "";
    user.bio = String(bio || "");

    await user.save();

    return NextResponse.json({ message: "Profile updated", success: true });
  } catch (error) {
    return internalError(error);
  }
}
