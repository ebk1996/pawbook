import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import Post from "@models/postModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { badRequest, internalError, unauthorized } from "@/src/lib/response";
import { isLocalUploadUrl } from "@/src/lib/upload-validation";

type UserSummary = { _id: { toString(): string }; username: string; name?: string; image?: string };
type FeedPost = { _id: { toString(): string }; body: string; attachment?: string; createdAt: Date; author: UserSummary; likes?: UserSummary[]; comments?: Array<{ _id: { toString(): string }; body: string; createdAt: Date; author: UserSummary }> };

function serialize(post: FeedPost, userId: string) {
  return {
    id: post._id.toString(),
    body: post.body,
    attachment: post.attachment || "",
    createdAt: post.createdAt,
    author: { id: post.author._id.toString(), username: post.author.username, name: post.author.name || "", image: post.author.image || "" },
    likes: (post.likes || []).map((user) => ({ id: user._id.toString(), username: user.username, name: user.name || "", image: user.image || "" })),
    comments: (post.comments || []).map((comment) => ({
      id: comment._id.toString(), body: comment.body, createdAt: comment.createdAt,
      author: { id: comment.author._id.toString(), username: comment.author.username, name: comment.author.name || "", image: comment.author.image || "" },
    })),
    likedByMe: (post.likes || []).some((user) => user._id.toString() === userId),
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) return unauthorized();
    await connect();
    const visibleAuthors = [...(user.following || []), user._id];
    const posts = await Post.find({ author: { $in: visibleAuthors } }).sort({ createdAt: -1 }).populate("author", "username name image").populate("likes", "username name image").populate("comments.author", "username name image").lean() as unknown as FeedPost[];
    return NextResponse.json({ currentUserId: user._id.toString(), posts: posts.map((post) => serialize(post, user._id.toString())) });
  } catch (error) {
    return internalError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) return unauthorized("You must be logged in to post");
    const { body, attachment = "" } = await request.json();
    if (!String(body || "").trim()) return badRequest("Write something before posting");
    if (attachment && !isLocalUploadUrl(String(attachment))) {
      return badRequest("Attachment must be a local /uploads/... URL");
    }
    await connect();
    const post = await Post.create({ author: user._id, body: String(body).trim(), attachment: String(attachment) });
    await post.populate("author", "username name image");
    return NextResponse.json({ post: serialize(post.toObject(), user._id.toString()) }, { status: 201 });
  } catch (error) {
    return internalError(error);
  }
}
