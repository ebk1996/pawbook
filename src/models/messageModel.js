import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Message = mongoose.models.messages || mongoose.model("messages", messageSchema);
export default Message;
