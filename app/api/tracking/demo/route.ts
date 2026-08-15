import { NextResponse } from "next/server";
import { CallResultSchema, DenialLetterSchema } from "@/lib/contracts";
import { demoDenial } from "@/lib/demo-data";
import { demoCallResult } from "@/lib/calls";
import { sendCallResultToN8n } from "@/lib/tracking";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const runId = typeof body.run_id === "string" ? body.run_id : "run-demo";
  const denial = DenialLetterSchema.parse(body.denial ?? demoDenial);
  const callResult = CallResultSchema.parse(body.call_result ?? demoCallResult());
  const result = await sendCallResultToN8n({ runId, denial, callResult });
  return NextResponse.json(result);
}
