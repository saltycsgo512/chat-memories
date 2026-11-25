import { NextResponse } from "next/server";
import { deleteMemory, getMemory, updateMemory } from "../../../../src";

interface Params {
  params: Promise<{ id: string }>;
}

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as {
    content?: string;
  } | null;
  if (!body || typeof body.content !== "string" || body.content.trim() === "") {
    return NextResponse.json(
      { error: "content string required" },
      { status: 400 },
    );
  }
  const memory = updateMemory(id, body.content);
  if (!memory) {
    return NextResponse.json({ error: "memory not found" }, { status: 404 });
  }
  return NextResponse.json({ memory });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  if (!getMemory(id)) {
    return NextResponse.json({ error: "memory not found" }, { status: 404 });
  }
  deleteMemory(id);
  return new NextResponse(null, { status: 204 });
}
