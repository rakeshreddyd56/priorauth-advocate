import { NextResponse } from "next/server";
import { AppealLetterSchema, DenialLetterSchema } from "@/lib/contracts";
import { demoAppeal, demoDenial } from "@/lib/demo-data";
import { runVoicePrep } from "@/lib/agents";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const denial = DenialLetterSchema.parse(body.denial ?? demoDenial);
  const appeal = AppealLetterSchema.parse(body.appeal ?? demoAppeal);
  return NextResponse.json(await runVoicePrep(denial, appeal));
}
