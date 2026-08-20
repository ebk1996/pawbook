import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import User from "@models/userModel";
import Message from "@models/messageModel";
import Notification from "@models/notificationModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { checkRateLimit } from "@/src/lib/rate-limit";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser(request);
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const otherUserId = request.nextUrl.searchParams.get("userId");
  if (!otherUserId) return NextResponse.json({ message: "A userId is required" }, { status: 400 });

  await connect();
  const messages = await Message.find({
    $or: [
      { sender: user._id, recipient: otherUserId },
      { sender: otherUserId, recipient: user._id },
    ],
  }).sort({ createdAt: 1 }).lean();

  await Message.updateMany({ sender: otherUserId, recipient: user._id, read: false }, { $set: { read: true } });

  return NextResponse.json({ currentUserId: user._id.toString(), messages: messages.map((message) => ({ id: message._id.toString(), senderId: message.sender.toString(), recipientId: message.recipient.toString(), body: message.body, createdAt: message.createdAt })) });
}

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, { scope: "messages", limit: 50, windowMs: 60_000 });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { message: "Too many messages. Try again later." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter) } }
    );
  }

  const user = await getCurrentUser(request);
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const { recipientId, body } = await request.json();
  if (typeof recipientId !== "string" || !String(body || "").trim()) return NextResponse.json({ message: "Choose a recipient and write a message" }, { status: 400 });
  if (recipientId === user._id.toString()) return NextResponse.json({ message: "You cannot message yourself" }, { status: 400 });

  await connect();
  const recipient = await User.findById(recipientId).select("_id");
  if (!recipient) return NextResponse.json({ message: "Recipient not found" }, { status: 404 });
  const message = await Message.create({ sender: user._id, recipient: recipient._id, body: String(body).trim() });
  const now = new Date();
  // Collection insertion keeps messaging reliable even if an older Mongoose
  // notification model is retained by Next's development hot reload.
  await Notification.collection.insertOne({ recipient: recipient._id, actor: user._id, post: null, message: message._id, type: "message", commentBody: message.body, adoptionStatus: "pending", read: false, createdAt: now, updatedAt: now });
  return NextResponse.json({ message: { id: message._id.toString(), senderId: message.sender.toString(), recipientId: message.recipient.toString(), body: message.body, createdAt: message.createdAt } }, { status: 201 });
}
