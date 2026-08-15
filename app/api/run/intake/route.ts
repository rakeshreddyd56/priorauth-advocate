import { NextResponse } from "next/server";
import { runIntake } from "@/lib/agents";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { raw_text?: string };
  const result = await runIntake(body.raw_text);
  return NextResponse.json(result);
}
