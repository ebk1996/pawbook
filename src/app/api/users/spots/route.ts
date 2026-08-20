import { NextRequest, NextResponse } from "next/server";
import { connect } from "@dbConfig/dbConfig";
import Spot from "@models/spotModel";
import User from "@models/userModel";
import { getCurrentUser } from "@/src/lib/current-user";
import { badRequest, internalError, unauthorized } from "@/src/lib/response";

const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_ADDRESS_LENGTH = 300;

function parseCoordinate(value: unknown): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return unauthorized();
    }
    await connect();
    const adoptedUsers = await User.find({ adoptedBy: user._id }).select("_id").lean();
    const adoptedUserIds = adoptedUsers.map((u) => u._id);
    const spots = await Spot.find({ createdBy: { $in: adoptedUserIds } }).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ spots });
  } catch (error) {
    return internalError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return unauthorized();
    }

    const body = await request.json();
    const { title, description, type, address, lat, lng } = body;

    const titleValue = String(title || "").trim();
    if (!titleValue) {
      return badRequest("Spot title is required");
    }
    if (titleValue.length > MAX_TITLE_LENGTH) {
      return badRequest(`Spot title must be ${MAX_TITLE_LENGTH} characters or fewer`);
    }
    if (String(description || "").length > MAX_DESCRIPTION_LENGTH) {
      return badRequest(`Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer`);
    }
    if (String(address || "").length > MAX_ADDRESS_LENGTH) {
      return badRequest(`Address must be ${MAX_ADDRESS_LENGTH} characters or fewer`);
    }

    const latValue = parseCoordinate(lat);
    const lngValue = parseCoordinate(lng);
    if (latValue === null || lngValue === null) {
      return badRequest("Valid latitude and longitude are required");
    }
    if (latValue < -90 || latValue > 90) {
      return badRequest("Latitude must be between -90 and 90");
    }
    if (lngValue < -180 || lngValue > 180) {
      return badRequest("Longitude must be between -180 and 180");
    }

    await connect();

    const spot = await Spot.create({
      title: titleValue,
      description: String(description || ""),
      type: String(type || ""),
      address: String(address || ""),
      lat: latValue,
      lng: lngValue,
      createdBy: user._id,
    });

    return NextResponse.json({ spot, success: true });
  } catch (error) {
    return internalError(error);
  }
}
