import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import User from "@models/userModel";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { getCurrentUser } from "@/src/lib/current-user";
import { badRequest, internalError, unauthorized } from "@/src/lib/response";
import { sanitizeFilename, validateImageUpload } from "@/src/lib/upload-validation";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return unauthorized();
    }

    const formData = await request.formData();
    const file = formData.get("image") as File | null;
    if (!file) {
      return badRequest("No image provided");
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const validation = validateImageUpload(buffer, file.type);
    if (!validation.ok) {
      return badRequest(validation.message);
    }

    const safeName = sanitizeFilename(file.name, validation.extension);
    await connect();
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, safeName), buffer);

    const publicUrl = `/uploads/${safeName}`;
    await User.findByIdAndUpdate(user._id, { image: publicUrl });

    return NextResponse.json({ url: publicUrl, success: true });
  } catch (error) {
    return internalError(error);
  }
}
