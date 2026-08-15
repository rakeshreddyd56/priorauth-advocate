import { NextResponse } from "next/server";
import { DenialLetterSchema, DemoRunResultSchema, VoiceScriptSchema } from "@/lib/contracts";
import { demoPolicy } from "@/lib/demo-data";
import { getRun } from "@/lib/storage";
import { startElevenLabsCall } from "@/lib/calls";
import { attachCallAndTracking } from "@/lib/planner";
import { sendCallResultToN8n } from "@/lib/tracking";

export const maxDuration = 30;

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const runId = typeof body.run_id === "string" ? body.run_id : undefined;
  const stored = runId ? await getRun(runId) : undefined;
  const run = stored ?? DemoRunResultSchema.parse(body.run ?? {
    run_id: runId ?? "run-demo",
    runtime: "demo",
    lanes: [],
    denial: body.denial,
    policy: body.policy ?? demoPolicy,
    appeal: body.appeal,
    voice_script: body.voice_script,
    call_result: null,
    tracking: null,
    notice: "Administrative advocacy. Not medical advice.",
  });

  const denial = DenialLetterSchema.parse(run.denial);
  const voiceScript = VoiceScriptSchema.parse(run.voice_script);

  try {
    const call = await startElevenLabsCall(voiceScript, run.run_id);
    if (call.mode === "demo") {
      const tracked = await sendCallResultToN8n({ runId: run.run_id, denial, callResult: call.call_result });
      const updated = await attachCallAndTracking(run, call.call_result, tracked.plan);
      return NextResponse.json({ ...updated, call_mode: call.mode, message: call.message });
    }
    return NextResponse.json({
      run_id: run.run_id,
      call_mode: call.mode,
      conversation_id: call.conversation_id,
      call_sid: call.call_sid,
      call_result: null,
      tracking: null,
      message: call.message,
    });
  } catch (error) {
    const fallbackCall = (await import("@/lib/calls")).demoCallResult();
    const tracked = await sendCallResultToN8n({ runId: run.run_id, denial, callResult: fallbackCall });
    const updated = await attachCallAndTracking(run, fallbackCall, tracked.plan);
    return NextResponse.json({
      ...updated,
      call_mode: "fallback",
      message: "Live call was unavailable; the successful rehearsal transcript is shown.",
      warning: error instanceof Error ? error.message : "ElevenLabs call failed",
    });
  }
}
