import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
    post: { type: mongoose.Schema.Types.ObjectId, ref: "posts", default: null },
    type: { type: String, enum: ["like", "comment", "follow", "adoption_request", "message"], required: true },
    message: { type: mongoose.Schema.Types.ObjectId, ref: "messages", default: null },
    commentBody: { type: String, default: "" },
    adoptionStatus: { type: String, enum: ["pending", "approved", "declined"], default: "pending" },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const existingNotificationModel = mongoose.models.notifications;
// During development, Next can retain an older compiled Mongoose model after a
// schema edit. Ensure the new follow-notification shape works without a restart.
if (existingNotificationModel) {
  existingNotificationModel.schema.path("post").required(false);
  existingNotificationModel.schema.path("post").default(null);
}

const Notification = existingNotificationModel || mongoose.model("notifications", notificationSchema);
export default Notification;
