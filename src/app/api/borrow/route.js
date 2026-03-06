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

export async function GET(req) {
  const user = await verifyToken(req);
  if (!user) return unauthorized();

  try {
    const client = await getClientPromise();
    const db = client.db("library_final");

    const requests =
      user.role === "ADMIN"
        ? await db.collection("borrow").find({}).toArray()
        : await db.collection("borrow").find({ userId: user.id }).toArray();

    return NextResponse.json(requests, {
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

  try {
    const body = await req.json();

    if (!body.bookId || !body.targetDate) {
      return NextResponse.json(
        { message: "Missing required request data" },
        { status: 400, headers: corsHeaders }
      );
    }

    const client = await getClientPromise();
    const db = client.db("library_final");

    const book = await db.collection("books").findOne({
      _id: new ObjectId(body.bookId),
      status: { $ne: "DELETED" },
    });

    if (!book) {
      return NextResponse.json(
        { message: "Book not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    const requestStatus =
      Number(book.quantity) > 0 ? "INIT" : "CLOSE-NO-AVAILABLE-BOOK";

    const result = await db.collection("borrow").insertOne({
      userId: user.id,
      userEmail: user.email,
      bookId: body.bookId,
      bookTitle: book.title,
      createdAt: new Date(),
      targetDate: body.targetDate,
      status: requestStatus,
    });

    return NextResponse.json(
      {
        insertedId: result.insertedId,
        status: requestStatus,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    return NextResponse.json(
      { message: error.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function PATCH(req) {
  const user = await verifyToken(req);
  if (!user) return unauthorized();
  if (user.role !== "ADMIN") return forbidden();

  try {
    const body = await req.json();
    const { requestId, status } = body;

    if (!requestId || !status) {
      return NextResponse.json(
        { message: "Missing requestId or status" },
        { status: 400, headers: corsHeaders }
      );
    }

    const allowedStatuses = [
      "INIT",
      "CLOSE-NO-AVAILABLE-BOOK",
      "ACCEPTED",
      "CANCEL-ADMIN",
      "CANCEL-USER",
    ];

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { message: "Invalid status" },
        { status: 400, headers: corsHeaders }
      );
    }

    const client = await getClientPromise();
    const db = client.db("library_final");

    const borrowRequest = await db.collection("borrow").findOne({
      _id: new ObjectId(requestId),
    });

    if (!borrowRequest) {
      return NextResponse.json(
        { message: "Borrow request not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    await db.collection("borrow").updateOne(
      { _id: new ObjectId(requestId) },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );

    if (status === "ACCEPTED") {
      await db.collection("books").updateOne(
        {
          _id: new ObjectId(borrowRequest.bookId),
          quantity: { $gt: 0 },
        },
        {
          $inc: { quantity: -1 },
        }
      );
    }

    return NextResponse.json(
      { message: "Borrow request updated successfully" },
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    return NextResponse.json(
      { message: error.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}