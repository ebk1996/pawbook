import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/src/lib/current-user";
import { internalError, unauthorized } from "@/src/lib/response";

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return unauthorized();
    }

    return NextResponse.json({
      followers: currentUser.followers?.length || 0,
      following: currentUser.following?.length || 0,
    });
  } catch (error) {
    return internalError(error);
  }
}
