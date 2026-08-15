import { NextResponse } from "next/server";
import { demoCallResult } from "@/lib/calls";
import { demoDenial } from "@/lib/demo-data";
import { demoMode } from "@/lib/gemini";
import { getRun } from "@/lib/storage";
import { buildTrackingPlan } from "@/lib/tracking";

export async function GET(_request: Request, context: { params: Promise<{ runId: string }> }) {
  const { runId } = await context.params;
  const run = await getRun(runId);
  if (!run && demoMode()) {
    const callResult = demoCallResult();
    return NextResponse.json({
      run_id: runId,
      call_result: callResult,
      tracking: buildTrackingPlan(runId, demoDenial, callResult),
      source: "demo-fallback",
    });
  }
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });
  return NextResponse.json({ run_id: run.run_id, tracking: run.tracking, call_result: run.call_result });
}
