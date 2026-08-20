import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import User from "@models/userModel";
import Notification from "@models/notificationModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { checkRateLimit } from "@/src/lib/rate-limit";
import { badRequest, internalError, notFound, unauthorized } from "@/src/lib/response";

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkRateLimit(request, { scope: "adopt", limit: 30, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { message: "Too many adoption requests. Try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter) } }
      );
    }

    const currentUser = await getCurrentUser(request);
    if (!currentUser) return unauthorized();

    const { dogId } = await request.json();
    if (typeof dogId !== "string") return badRequest("Invalid adoption request");
    await connect();

    const dog = await User.findById(dogId);
    if (!dog) return notFound("Dog not found");
    if (dog._id.toString() === currentUser._id.toString()) return badRequest("You cannot adopt your own profile");
    if (dog.adopted) return badRequest("This dog has already been adopted");

    const existingRequest = await Notification.collection.findOne({ recipient: dog._id, actor: currentUser._id, type: "adoption_request", adoptionStatus: "pending" });
    if (existingRequest) {
      return NextResponse.json({ message: "An adoption request is already waiting for approval" }, { status: 409 });
    }

    const now = new Date();
    await Notification.collection.insertOne({ recipient: dog._id, actor: currentUser._id, post: null, type: "adoption_request", commentBody: "", adoptionStatus: "pending", read: false, createdAt: now, updatedAt: now });
    return NextResponse.json({ success: true, pending: true, message: "Adoption request sent for approval" }, { status: 201 });
  } catch (error: unknown) {
    return internalError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) return unauthorized();

    const { notificationId, decision } = await request.json();
    if (typeof notificationId !== "string" || !["approved", "declined"].includes(decision)) return badRequest("Invalid adoption decision");
    if (!mongoose.Types.ObjectId.isValid(notificationId)) return notFound("Adoption request not found");
    await connect();

    const requestId = new mongoose.Types.ObjectId(notificationId);
    const adoptionRequest = await Notification.collection.findOne({ _id: requestId, recipient: currentUser._id, type: "adoption_request", adoptionStatus: "pending" });
    if (!adoptionRequest) return notFound("Adoption request not found or already handled");

    if (decision === "approved") {
      const result = await User.updateOne({ _id: currentUser._id, adopted: false }, { $set: { adopted: true, adoptionDate: new Date(), adoptedBy: adoptionRequest.actor } });
      if (!result.modifiedCount) return badRequest("This profile has already been adopted");
    }
    await Notification.collection.updateOne({ _id: requestId }, { $set: { adoptionStatus: decision, read: true, updatedAt: new Date() } });
    return NextResponse.json({ success: true, adoptionStatus: decision });
  } catch (error: unknown) {
    return internalError(error);
  }
}
