import { CallResultSchema, TrackingPlanSchema, type CallResult, type DenialLetter, type TrackingPlan } from "./contracts";
import { logEvent } from "./google-cloud";

function plusDays(base: Date, days: number) {
  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + days);
  next.setUTCHours(16, 0, 0, 0);
  return next.toISOString();
}

export function buildTrackingPlan(runId: string, denial: DenialLetter, result: CallResult, filedAt = new Date()) {
  const filedAtIso = filedAt.toISOString();
  const plan: TrackingPlan = {
    run_id: runId,
    filed_at_iso: filedAtIso,
    appeal_deadline_iso: denial.appeal_deadline_iso,
    next_action_iso: plusDays(filedAt, 5),
    followups: [
      { at_iso: plusDays(filedAt, 5), task: "status_call", owner: "n8n", status: result.status === "filed" ? "scheduled" : "waiting" },
      { at_iso: plusDays(filedAt, 14), task: "fax_refile", owner: "user", status: "scheduled" },
      { at_iso: denial.appeal_deadline_iso, task: "state_complaint", owner: "user", status: "scheduled" },
    ],
    escalation_ready: {
      state_complaint: true,
      external_review_packet: false,
    },
  };
  return TrackingPlanSchema.parse(plan);
}

export async function sendCallResultToN8n(args: {
  runId: string;
  denial: DenialLetter;
  callResult: CallResult;
}) {
  const fallback = buildTrackingPlan(args.runId, args.denial, args.callResult);
  const webhook = process.env.N8N_WEBHOOK_URL?.trim();
  if (!webhook) return { plan: fallback, source: "demo-fallback" as const };

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.N8N_API_KEY ? { "x-api-key": process.env.N8N_API_KEY } : {}),
      },
      body: JSON.stringify({
        run_id: args.runId,
        filed_at_iso: new Date().toISOString(),
        appeal_deadline_iso: args.denial.appeal_deadline_iso,
        confirmation_number: args.callResult.confirmation_number,
        insurer: args.denial.insurer,
        service_or_drug: args.denial.service_or_drug,
        call_status: args.callResult.status,
        call_result: args.callResult,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`n8n responded ${response.status}`);
    const plan = TrackingPlanSchema.parse(await response.json());
    await logEvent("tracking plan received from n8n", { run_id: args.runId });
    return { plan, source: "n8n" as const };
  } catch (error) {
    await logEvent("n8n tracking failed; static plan returned", {
      run_id: args.runId,
      error: error instanceof Error ? error.message : "unknown",
    });
    return { plan: fallback, source: "demo-fallback" as const, warning: "Tracking setup pending; local plan is active." };
  }
}

export function parseCallResult(input: unknown) {
  return CallResultSchema.parse(input);
}
