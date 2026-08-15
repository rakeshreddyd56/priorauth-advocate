import { CallResultSchema, type CallResult, type VoiceScript } from "./contracts";
import { demoTranscript } from "./demo-data";
import { logEvent } from "./google-cloud";

export function demoCallResult(): CallResult {
  return CallResultSchema.parse({
    call_sid: "CA-demo-priorauth-advocate",
    conversation_id: "conv-demo-priorauth-advocate",
    duration_sec: 72,
    transcript_segments: demoTranscript,
    confirmation_number: "A4-7821",
    status: "filed",
  });
}

export async function startElevenLabsCall(script: VoiceScript, runId: string) {
  const toNumber = process.env.TWILIO_DEMO_NUMBER ?? process.env.TWILIO_TO_NUMBER;
  const configured = process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_AGENT_ID && process.env.ELEVENLABS_PHONE_NUMBER_ID && toNumber;
  if (process.env.DEMO === "1" || !configured) {
    return { mode: "demo" as const, call_result: demoCallResult(), message: "Simulated call completed against the owned Twilio IVR." };
  }

  const response = await fetch("https://api.elevenlabs.io/v1/convai/twilio/outbound-call", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "xi-api-key": process.env.ELEVENLABS_API_KEY!,
    },
    body: JSON.stringify({
      agent_id: process.env.ELEVENLABS_AGENT_ID,
      agent_phone_number_id: process.env.ELEVENLABS_PHONE_NUMBER_ID,
      to_number: toNumber,
      call_recording_enabled: false,
      conversation_initiation_client_data: {
        dynamic_variables: {
          run_id: runId,
          opening_line: script.opening_line,
          member_id_last4: script.verification_fields.member_id_last4,
          service_or_drug: script.verification_fields.service_or_drug,
          insurer: script.verification_fields.insurer,
          appeal_summary_30_sec: script.appeal_summary_30_sec,
          max_call_duration_sec: String(script.max_call_duration_sec),
        },
      },
    }),
    signal: AbortSignal.timeout(12000),
  });
  const payload = (await response.json()) as { conversation_id?: string; callSid?: string; message?: string };
  if (!response.ok || !payload.conversation_id) {
    throw new Error(payload.message ?? `ElevenLabs call start failed with ${response.status}`);
  }
  await logEvent("ElevenLabs outbound call started", { run_id: runId, conversation_id: payload.conversation_id });
  return {
    mode: "elevenlabs" as const,
    conversation_id: payload.conversation_id,
    call_sid: payload.callSid ?? "pending",
    message: "Call started. Waiting for the post-call webhook.",
  };
}
