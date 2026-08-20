import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    attachment: { type: String, default: "" },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "users" }],
    comments: [
      {
        author: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
        body: { type: String, required: true, trim: true, maxlength: 1000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

const Post = mongoose.models.posts || mongoose.model("posts", postSchema);
export default Post;
