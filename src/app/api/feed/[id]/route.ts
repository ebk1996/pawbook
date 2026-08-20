import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import Post from "@models/postModel";
import Notification from "@models/notificationModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { internalError, notFound, unauthorized } from "@/src/lib/response";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser(request);
    if (!user) return unauthorized();
    const { id } = await params;
    await connect();
    const post = await Post.findById(id);
    if (!post) return notFound("Post not found");
    if (post.author.toString() !== user._id.toString()) {
      return NextResponse.json({ message: "You can only delete your own posts" }, { status: 403 });
    }
    await Promise.all([Notification.deleteMany({ post: post._id }), post.deleteOne()]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return internalError(error);
  }
}
