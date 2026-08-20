import { NextRequest, NextResponse } from "next/server";
import bcryptjs from "bcryptjs";
import { findUserByEmail } from "@/src/lib/auth-store";
import { signToken } from "@/src/lib/current-user";
import { checkRateLimit } from "@/src/lib/rate-limit";
import { badRequest, internalError } from "@/src/lib/response";

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkRateLimit(request, { scope: "login", limit: 10, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { message: "Too many login attempts. Try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter) } }
      );
    }

    const reqBody = await request.json();
    const { email, password } = reqBody;
    const normalizedEmail = String(email || "").trim().toLowerCase();

    const user = await findUserByEmail(normalizedEmail);
    const INVALID_CREDENTIALS = "Invalid email or password";

    if (!user || !(await bcryptjs.compare(String(password), user.password))) {
      return badRequest(INVALID_CREDENTIALS);
    }

    const token = signToken({
      id: user._id.toString(),
      tokenVersion: user.tokenVersion ?? 0,
    });

    const response = NextResponse.json({
      message: "Login successful",
      success: true,
    });

    response.cookies.set("token", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
    return response;
  } catch (error: unknown) {
    return internalError(error);
  }
}
