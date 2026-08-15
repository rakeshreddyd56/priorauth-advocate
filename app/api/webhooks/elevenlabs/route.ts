import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { CallResultSchema } from "@/lib/contracts";
import { demoDenial } from "@/lib/demo-data";
import { getRun } from "@/lib/storage";
import { sendCallResultToN8n } from "@/lib/tracking";
import { attachCallAndTracking } from "@/lib/planner";
import { logEvent } from "@/lib/google-cloud";

export const maxDuration = 30;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function validWebhook(rawBody: string, request: Request) {
  const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  const direct = request.headers.get("x-priorauth-webhook-secret");
  if (direct && direct === secret) return true;

  const signature = request.headers.get("elevenlabs-signature");
  if (!signature) return false;
  const values = Object.fromEntries(signature.split(",").map((part) => part.split("=", 2)));
  const timestamp = values.t;
  const provided = values.v0;
  if (!timestamp || !provided) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
}

function toCallResult(payload: Record<string, unknown>) {
  const data = isRecord(payload.data) ? payload.data : {};
  const transcript = Array.isArray(data.transcript) ? data.transcript : [];
  const transcriptSegments = transcript.map((turn, index) => {
    const item = isRecord(turn) ? turn : {};
    return {
      speaker: item.role === "agent" ? "agent" : item.role === "user" ? "ivr" : "system",
      text: String(item.message ?? item.text ?? ""),
      t: index * 4,
    };
  });
  const transcriptText = transcriptSegments.map((segment: { text: string }) => segment.text).join(" ");
  const confirmation = transcriptText.match(/\b[A-Z]\d-\d{4}\b/)?.[0] ?? null;
  const metadata = isRecord(data.metadata) ? data.metadata : {};
  const metadataBody = isRecord(metadata.body) ? metadata.body : {};
  const callSid = metadata.call_sid ?? metadata.twilio_call_sid ?? metadataBody.CallSid ?? `call-${data.conversation_id ?? "unknown"}`;
  const status = payload.type === "call_initiation_failure" ? "failed" : confirmation ? "filed" : "callback_required";
  return CallResultSchema.parse({
    call_sid: String(callSid),
    conversation_id: String(data.conversation_id ?? "unknown"),
    duration_sec: Number(metadata.call_duration_secs ?? metadata.duration_sec ?? 0) || 0,
    transcript_segments: transcriptSegments,
    confirmation_number: confirmation,
    status,
  });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!validWebhook(rawBody, request)) return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });

  try {
    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    const data = isRecord(payload.data) ? payload.data : {};
    const initiation = isRecord(data.conversation_initiation_client_data) ? data.conversation_initiation_client_data : {};
    const variables = isRecord(initiation.dynamic_variables) ? initiation.dynamic_variables : {};
    const metadata = isRecord(data.metadata) ? data.metadata : {};
    const runId = String(variables.run_id ?? metadata.user_id ?? "");
    const callResult = toCallResult(payload);
    const run = runId ? await getRun(runId) : undefined;

    if (run) {
      const tracked = await sendCallResultToN8n({ runId, denial: run.denial, callResult });
      await attachCallAndTracking(run, callResult, tracked.plan);
    } else {
      await logEvent("ElevenLabs webhook received without a known run", { run_id: runId, conversation_id: callResult.conversation_id });
    }

    return NextResponse.json({ received: true, run_id: runId, call_result: callResult, fallback_denial: !run ? demoDenial.insurer : undefined });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid webhook payload" }, { status: 400 });
  }
}
