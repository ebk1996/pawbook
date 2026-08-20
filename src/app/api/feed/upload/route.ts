import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/src/lib/current-user";
import { badRequest, internalError, unauthorized } from "@/src/lib/response";
import { sanitizeFilename, validateImageUpload } from "@/src/lib/upload-validation";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) return unauthorized();

    const formData = await request.formData();
    const file = formData.get("attachment") as File | null;
    if (!file) return badRequest("Choose an image attachment");

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateImageUpload(buffer, file.type);
    if (!validation.ok) return badRequest(validation.message);

    const safeName = sanitizeFilename(file.name, validation.extension);
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, safeName), buffer);
    return NextResponse.json({ url: `/uploads/${safeName}` });
  } catch (error) {
    return internalError(error);
  }
}
