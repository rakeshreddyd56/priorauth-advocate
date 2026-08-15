import { randomUUID } from "node:crypto";
import { runDrafting, runIntake, runPolicy, runVoicePrep } from "./agents";
import { demoDenial } from "./demo-data";
import { preferredRuntime } from "./gemini";
import { logEvent } from "./google-cloud";
import { saveRun } from "./storage";
import { DemoRunResultSchema, type DemoRunResult, type LaneState } from "./contracts";

export async function runDemoPlanner(rawText = demoDenial.raw_text): Promise<DemoRunResult> {
  const runId = `run-${randomUUID().slice(0, 8)}`;
  const startedAt = Date.now();

  const [intake, policy] = await Promise.all([runIntake(rawText), runPolicy(rawText)]);
  const drafting = await runDrafting(intake.value, policy.value);
  const voice = await runVoicePrep(intake.value, drafting.value);

  const laneRuntime = preferredRuntime();
  const lanes: LaneState[] = [
    { id: "intake", label: "Intake", status: "done", detail: "Denial facts redacted to administrative fields", runtime: intake.runtime },
    { id: "policy", label: "Policy", status: "done", detail: `Matched policy ${policy.value.policy_id} and pulled ${policy.value.pulled_clauses.length} clauses`, runtime: policy.runtime },
    { id: "drafting", label: "Drafting", status: "done", detail: "Appeal packet ready for review", runtime: drafting.runtime },
    { id: "voice", label: "Voice", status: "done", detail: "Call script ready for ElevenLabs", runtime: voice.runtime },
    { id: "tracking", label: "Tracking", status: "queued", detail: "Waiting for a call result", runtime: laneRuntime },
  ];

  const result = DemoRunResultSchema.parse({
    run_id: runId,
    runtime: [intake.runtime, policy.runtime, drafting.runtime, voice.runtime].includes("managed-agent")
      ? "managed-agent"
      : [intake.runtime, policy.runtime, drafting.runtime, voice.runtime].includes("raw-gemini")
        ? "raw-gemini"
        : "demo",
    lanes,
    denial: intake.value,
    policy: policy.value,
    appeal: drafting.value,
    voice_script: voice.value,
    call_result: null,
    tracking: null,
    notice: "Administrative advocacy. Not medical advice.",
  });

  await saveRun(result);
  await logEvent("planner completed", { run_id: runId, elapsed_ms: Date.now() - startedAt, runtime: result.runtime });
  return result;
}

export async function attachCallAndTracking(run: DemoRunResult, callResult: DemoRunResult["call_result"], tracking: DemoRunResult["tracking"]) {
  const next = DemoRunResultSchema.parse({
    ...run,
    call_result: callResult,
    tracking,
    lanes: run.lanes.map((lane) =>
      lane.id === "tracking"
        ? { ...lane, status: tracking ? "done" : "running", detail: tracking ? "Day 5 / 14 / 30 follow-ups armed" : "Call filed; syncing n8n plan" }
        : lane,
    ),
  });
  await saveRun(next);
  return next;
}
