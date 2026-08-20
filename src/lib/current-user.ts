import jwt from "jsonwebtoken";
import { NextRequest, NextResponse } from "next/server";
import { findUserById } from "./auth-store";
import { unauthorized } from "./response";

const DEV_FALLBACK_SECRET = "dev-secret-change-me";
const MIN_SECRET_LENGTH = 32;

export type UserDoc = {
  _id: { toString(): string; equals(other: unknown): boolean };
  username: string;
  email: string;
  password: string;
  name: string;
  age: number;
  location: string;
  image: string;
  bio: string;
  adopted: boolean;
  followers: Array<{ toString(): string }>;
  following: Array<{ toString(): string }>;
  tokenVersion: number;
  isAdmin: boolean;
  save: () => Promise<unknown>;
  populate: (options: unknown) => Promise<unknown>;
};

export type TokenPayload = { id: string; tokenVersion: number };

/**
 * Resolve the JWT signing secret. Production fails fast when TOKEN_SECRET is
 * missing or weak; development keeps working with a clearly-warned fallback.
 */
export function getTokenSecret(): string {
  const secret = process.env.TOKEN_SECRET;
  if (secret && secret.length >= MIN_SECRET_LENGTH) return secret;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `TOKEN_SECRET must be set to a value of at least ${MIN_SECRET_LENGTH} characters in production`
    );
  }

  console.warn(
    "[auth] TOKEN_SECRET is missing or weak - using the development fallback. Set a strong TOKEN_SECRET before deploying."
  );
  return DEV_FALLBACK_SECRET;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, getTokenSecret(), { expiresIn: "1d" });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, getTokenSecret()) as TokenPayload;
    if (!decoded || typeof decoded.id !== "string") return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function getCurrentUser(request: NextRequest): Promise<UserDoc | null> {
  const token = request.cookies.get("token")?.value;
  if (!token) return null;

  const decoded = verifyToken(token);
  if (!decoded) return null;

  const user = (await findUserById(decoded.id)) as unknown as UserDoc | null;
  if (!user) return null;

  // Token-version revocation: a signed-out session (or any superseded token)
  // carries a tokenVersion older than the user's current one.
  const currentVersion = user.tokenVersion ?? 0;
  if ((decoded.tokenVersion ?? 0) !== currentVersion) return null;

  return user;
}

/**
 * Authentication guard for API routes. Returns the authenticated user, or a
 * ready-to-send 401 response when the request is unauthenticated.
 */
export async function requireAuth(
  request: NextRequest
): Promise<{ user: UserDoc } | { response: NextResponse }> {
  const user = await getCurrentUser(request);
  if (!user) return { response: unauthorized() };
  return { user };
}
