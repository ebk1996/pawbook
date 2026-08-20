import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/src/lib/current-user";
import { internalError } from "@/src/lib/response";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (user) {
      // Bump the token version so every previously issued session is revoked
      // server-side, not just cleared from this browser.
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
      await user.save();
    }

    const response = NextResponse.json({
      message: "Logout successful",
      success: true,
    });
    response.cookies.set("token", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: new Date(0),
    });
    return response;
  } catch (error) {
    return internalError(error);
  }
}
