import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import Post from "@models/postModel";
import Notification from "@models/notificationModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { badRequest, internalError, notFound, unauthorized } from "@/src/lib/response";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser(request);
    if (!user) return unauthorized();
    const { body } = await request.json();
    if (!String(body || "").trim()) return badRequest("Comment cannot be empty");
    const { id } = await params;
    await connect();
    const post = await Post.findById(id);
    if (!post) return notFound("Post not found");
    post.comments.push({ author: user._id, body: String(body).trim() });
    await post.save();
    if (post.author.toString() !== user._id.toString()) {
      await Notification.collection.create({ recipient: post.author, actor: user._id, post: post._id, type: "comment", commentBody: String(body).trim() });
    }
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    return internalError(error);
  }
}
