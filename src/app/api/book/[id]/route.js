import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { verifyToken, unauthorized, forbidden } from "@/lib/auth";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: corsHeaders,
  });
}

export async function GET(req, context) {
  const user = await verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { id } = await context.params;

    const client = await getClientPromise();
    const db = client.db("library_final");

    const filter = { _id: new ObjectId(id) };

    if (user.role !== "ADMIN") {
      filter.status = { $ne: "DELETED" };
    }

    const book = await db.collection("books").findOne(filter);

    if (!book) {
      return NextResponse.json(
        { message: "Book not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    return NextResponse.json(book, {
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

export async function PATCH(req, context) {
  const user = await verifyToken(req);
  if (!user) return unauthorized();
  if (user.role !== "ADMIN") return forbidden();

  try {
    const { id } = await context.params;
    const body = await req.json();

    const updateData = {
      ...(body.title !== undefined && { title: body.title }),
      ...(body.author !== undefined && { author: body.author }),
      ...(body.quantity !== undefined && { quantity: Number(body.quantity) }),
      ...(body.location !== undefined && { location: body.location }),
      ...(body.status !== undefined && { status: body.status }),
      updatedAt: new Date(),
    };

    const client = await getClientPromise();
    const db = client.db("library_final");

    const result = await db.collection("books").updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    );

    return NextResponse.json(
      { modifiedCount: result.modifiedCount },
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    return NextResponse.json(
      { message: error.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function DELETE(req, context) {
  const user = await verifyToken(req);
  if (!user) return unauthorized();
  if (user.role !== "ADMIN") return forbidden();

  try {
    const { id } = await context.params;

    const client = await getClientPromise();
    const db = client.db("library_final");

    const result = await db.collection("books").updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: "DELETED",
          updatedAt: new Date(),
        },
      }
    );

    return NextResponse.json(
      { modifiedCount: result.modifiedCount },
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    return NextResponse.json(
      { message: error.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}