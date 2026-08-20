import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import Message from "@models/messageModel";
import { getCurrentUser } from "@/src/lib/current-user";

type ConversationUser = { _id: { toString(): string }; username: string; name?: string; image?: string };
type InboxMessage = { sender: ConversationUser; recipient: ConversationUser; body: string; createdAt: Date; read?: boolean };

export async function GET(request: NextRequest) {
  const user = await getCurrentUser(request);
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  await connect();
  const messages = await Message.find({ $or: [{ sender: user._id }, { recipient: user._id }] })
    .sort({ createdAt: -1 }).populate("sender", "username name image").populate("recipient", "username name image").lean() as unknown as InboxMessage[];
  const conversations = new Map<string, { user: { id: string; username: string; name: string; image: string }; lastBody: string; lastCreatedAt: Date; unreadCount: number }>();

  for (const message of messages) {
    const other = message.sender._id.toString() === user._id.toString() ? message.recipient : message.sender;
    const otherId = other._id.toString();
    const existing = conversations.get(otherId);
    const unreadCount = message.recipient._id.toString() === user._id.toString() && !message.read ? 1 : 0;
    if (existing) { existing.unreadCount += unreadCount; continue; }
    conversations.set(otherId, { user: { id: otherId, username: other.username, name: other.name || "", image: other.image || "" }, lastBody: message.body, lastCreatedAt: message.createdAt, unreadCount });
  }
  return NextResponse.json({ conversations: [...conversations.values()] });
}
