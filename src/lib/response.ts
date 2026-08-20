import { NextResponse } from "next/server";

export function internalError(error: unknown) {
  console.error("[internal error]", error);
  return NextResponse.json({ message: "Internal server error" }, { status: 500 });
}

export function badRequest(message: string) {
  return NextResponse.json({ message }, { status: 400 });
}

export function unauthorized(message = "Unauthorized") {
  return NextResponse.json({ message }, { status: 401 });
}

export function notFound(message = "Not found") {
  return NextResponse.json({ message }, { status: 404 });
}
