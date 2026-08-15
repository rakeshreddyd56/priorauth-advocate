import { NextResponse } from "next/server";
import { AppealLetterSchema, DenialLetterSchema, PolicyMatchSchema } from "@/lib/contracts";
import { demoDenial, demoPolicy } from "@/lib/demo-data";
import { runDrafting } from "@/lib/agents";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const denial = DenialLetterSchema.parse(body.denial ?? demoDenial);
  const policy = PolicyMatchSchema.parse(body.policy ?? demoPolicy);
  const result = await runDrafting(denial, policy);
  AppealLetterSchema.parse(result.value);
  return NextResponse.json(result);
}
