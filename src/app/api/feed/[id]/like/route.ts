import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import Post from "@models/postModel";
import Notification from "@models/notificationModel";
import { getCurrentUser } from "@/src/lib/current-user";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser(request);
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  await connect();
  const post = await Post.findById(id);
  if (!post) return NextResponse.json({ message: "Post not found" }, { status: 404 });
  const index = post.likes.findIndex((like: { toString(): string }) => like.toString() === user._id.toString());
  if (index >= 0) {
    return NextResponse.json({ message: "You have already liked this post" }, { status: 409 });
  }

  post.likes.push(user._id);
  await post.save();
  if (post.author.toString() !== user._id.toString()) {
    await Notification.create({ recipient: post.author, actor: user._id, post: post._id, type: "like" });
  }
  return NextResponse.json({ liked: true });
}
