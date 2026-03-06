import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import corsHeaders from "@/lib/cors";

const JWT_SECRET = process.env.JWT_SECRET || "mydefaulyjwtsecret";

export async function verifyToken(req) {
  try {
    const token = req.cookies.get("token")?.value;
    if (!token) return null;

    const decoded = jwt.verify(token, JWT_SECRET);
    return decoded;
  } catch (error) {
    return null;
  }
}

export function unauthorized() {
  return NextResponse.json(
    { message: "Unauthorized" },
    { status: 401, headers: corsHeaders }
  );
}

export function forbidden() {
  return NextResponse.json(
    { message: "Forbidden" },
    { status: 403, headers: corsHeaders }
  );
}