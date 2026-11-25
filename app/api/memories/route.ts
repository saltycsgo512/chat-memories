import { NextResponse } from "next/server";
import { addMemory, getMemory, listMemories } from "../../../src";

export async function GET() {
  return NextResponse.json({ memories: listMemories() });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    content?: string;
  } | null;
  if (!body || typeof body.content !== "string" || body.content.trim() === "") {
    return NextResponse.json(
      { error: "content string required" },
      { status: 400 },
    );
  }
  const { id, created } = addMemory(body.content);
  return NextResponse.json({ memory: getMemory(id), created }, { status: 201 });
}
