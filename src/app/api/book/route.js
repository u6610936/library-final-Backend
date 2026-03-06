import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { verifyToken, unauthorized, forbidden } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: corsHeaders,
  });
}

export async function GET(req) {
  const user = await verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { searchParams } = new URL(req.url);
    const title = searchParams.get("title");
    const author = searchParams.get("author");
    const includeDeleted = searchParams.get("includeDeleted");

    const client = await getClientPromise();
    const db = client.db("library_final");

    const filter = {};

    if (!(user.role === "ADMIN" && includeDeleted === "true")) {
      filter.status = { $ne: "DELETED" };
    }

    if (title) {
      filter.title = { $regex: title, $options: "i" };
    }

    if (author) {
      filter.author = { $regex: author, $options: "i" };
    }

    const books = await db.collection("books").find(filter).toArray();

    return NextResponse.json(books, {
      status: 200,
      headers: corsHeaders,
    });
  } catch (error) {
    return NextResponse.json(
      { message: error.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function POST(req) {
  const user = await verifyToken(req);
  if (!user) return unauthorized();
  if (user.role !== "ADMIN") return forbidden();

  try {
    const body = await req.json();

    if (!body.title || !body.author || body.quantity === undefined || !body.location) {
      return NextResponse.json(
        { message: "Missing required book data" },
        { status: 400, headers: corsHeaders }
      );
    }

    const client = await getClientPromise();
    const db = client.db("library_final");

    const result = await db.collection("books").insertOne({
      title: body.title,
      author: body.author,
      quantity: Number(body.quantity),
      location: body.location,
      status: "ACTIVE",
      createdAt: new Date(),
    });

    return NextResponse.json(
      { insertedId: result.insertedId },
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    return NextResponse.json(
      { message: error.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}