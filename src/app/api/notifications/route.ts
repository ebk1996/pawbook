import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import Notification from "@models/notificationModel";
import Post from "@models/postModel";
import { getCurrentUser } from "@/src/lib/current-user";

type NotificationRecord = { _id: { toString(): string }; type: "like" | "comment" | "follow" | "adoption_request" | "message"; adoptionStatus?: "pending" | "approved" | "declined"; commentBody?: string; createdAt: Date; actor: { _id: { toString(): string }; username: string; name?: string } | null; post: { body: string; comments?: Array<{ body: string; author: { _id: { toString(): string } } | null }> } | null };

export async function GET(request: NextRequest) {
  const user = await getCurrentUser(request);
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  await connect();
  const notifications = await Notification.find({ recipient: user._id }).sort({ createdAt: -1 }).limit(30).populate("actor", "username name image").populate({ path: "post", select: "body comments", populate: { path: "comments.author", select: "username" } }).lean() as unknown as NotificationRecord[];
  return NextResponse.json({ notifications: notifications.filter((item) => item.actor && (item.post || item.type === "follow" || item.type === "adoption_request" || item.type === "message")).map((item) => {
    const matchingComment = item.type === "comment" ? item.post?.comments?.slice().reverse().find((comment) => comment.author?._id.toString() === item.actor!._id.toString()) : null;
    return { id: item._id.toString(), type: item.type, adoptionStatus: item.adoptionStatus || "pending", commentBody: item.commentBody || matchingComment?.body || "", createdAt: item.createdAt, actor: { id: item.actor!._id.toString(), username: item.actor!.username, name: item.actor!.name || "" }, postBody: item.post?.body || "" };
  }) });
}
