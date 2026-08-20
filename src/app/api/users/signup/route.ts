import { NextRequest, NextResponse } from "next/server";
import bcryptjs from "bcryptjs";
import { createUser, findUserByEmail, findUserByUsername } from "@/src/lib/auth-store";
import { checkRateLimit } from "@/src/lib/rate-limit";
import { badRequest, internalError } from "@/src/lib/response";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72; // bcrypt truncates beyond this

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  );
}

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkRateLimit(request, { scope: "signup", limit: 20, windowMs: 60_000 });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { message: "Too many signup attempts. Try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter) } }
      );
    }

    const reqBody = await request.json();
    const { username, email, password } = reqBody;
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedUsername = String(username || "").trim();
    const passwordValue = String(password || "");

    if (!normalizedEmail || !normalizedUsername || !passwordValue) {
      return badRequest("Please fill in all fields");
    }

    if (passwordValue.length < MIN_PASSWORD_LENGTH) {
      return badRequest(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
    }

    if (Buffer.byteLength(passwordValue, "utf8") > MAX_PASSWORD_BYTES) {
      return badRequest(`Password must be ${MAX_PASSWORD_BYTES} bytes or fewer`);
    }

    const [existingUser, existingUsername] = await Promise.all([
      findUserByEmail(normalizedEmail),
      findUserByUsername(normalizedUsername),
    ]);
    if (existingUser) {
      return badRequest("User already exists");
    }
    if (existingUsername) {
      return badRequest("Username is already taken");
    }

    const salt = await bcryptjs.genSalt(10);
    const hashedPassword = await bcryptjs.hash(passwordValue, salt);

    try {
      const savedUser = await createUser({
        username: normalizedUsername,
        email: normalizedEmail,
        password: hashedPassword,
      });

      return NextResponse.json({
        message: "User created successfully",
        success: true,
        savedUser: {
          _id: savedUser._id.toString(),
          username: savedUser.username,
          email: savedUser.email,
        },
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return NextResponse.json({ message: "Username or email is already taken" }, { status: 409 });
      }
      throw error;
    }
  } catch (error: unknown) {
    return internalError(error);
  }
}
