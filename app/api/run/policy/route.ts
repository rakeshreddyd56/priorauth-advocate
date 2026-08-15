import { NextResponse } from "next/server";
import { DenialLetterSchema } from "@/lib/contracts";
import { demoDenial } from "@/lib/demo-data";
import { runPolicy } from "@/lib/agents";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (typeof body.raw_text === "string" && body.raw_text.trim()) {
    return NextResponse.json(await runPolicy(body.raw_text));
  }
  const denial = DenialLetterSchema.parse(body.denial ?? demoDenial);
  return NextResponse.json(await runPolicy(denial));
}
