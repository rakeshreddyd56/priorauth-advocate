import { z } from "zod";

const nullableString = z.string().nullable().default(null);

export const DenialLetterSchema = z.object({
  patient_name_redacted: z.string(),
  member_id: z.string(),
  insurer: z.string(),
  plan_name: z.string(),
  service_or_drug: z.string(),
  denial_reason_code: z.string(),
  denial_reason_text: z.string(),
  cited_policy_section: z.string(),
  appeal_deadline_iso: z.string(),
  contact_phone: z.string(),
  raw_text: z.string(),
});

export const PolicyMatchSchema = z.object({
  policy_id: z.string(),
  policy_title: z.string(),
  source_url: z.string(),
  clinical_criteria: z.array(z.string()),
  pulled_clauses: z.array(z.object({ text: z.string(), page: z.number().int() })),
  guideline_refs: z.array(z.object({ source: z.string(), citation: z.string() })),
});

export const AppealLetterSchema = z.object({
  to_address: z.string(),
  subject: z.string(),
  body_markdown: z.string(),
  citations: z.array(z.object({ source: z.string(), claim: z.string() })),
  short_summary_for_voice: z.string(),
  win_probability: z.number().min(0).max(1),
});

export const VoiceScriptSchema = z.object({
  call_goal: z.string(),
  opening_line: z.string(),
  verification_fields: z.object({
    patient_name_redacted: z.string(),
    member_id_last4: z.string(),
    service_or_drug: z.string(),
    insurer: z.string(),
  }),
  ivr_strategy: z.array(z.string()),
  appeal_summary_30_sec: z.string(),
  forbidden_phrases: z.array(z.string()),
  max_call_duration_sec: z.number().int().positive(),
});

export const CallResultSchema = z.object({
  call_sid: z.string(),
  conversation_id: z.string(),
  duration_sec: z.number().nonnegative(),
  transcript_segments: z.array(
    z.object({
      speaker: z.enum(["agent", "ivr", "rep", "system"]),
      text: z.string(),
      t: z.number().nonnegative(),
    }),
  ),
  confirmation_number: nullableString,
  status: z.enum(["filed", "callback_required", "failed"]),
});

export const TrackingPlanSchema = z.object({
  run_id: z.string(),
  filed_at_iso: z.string(),
  appeal_deadline_iso: z.string(),
  next_action_iso: z.string(),
  followups: z.array(
    z.object({
      at_iso: z.string(),
      task: z.enum(["status_call", "fax_refile", "state_complaint", "external_review_packet"]),
      owner: z.enum(["n8n", "user"]),
      status: z.enum(["scheduled", "waiting", "done", "blocked"]),
    }),
  ),
  escalation_ready: z.object({
    state_complaint: z.boolean(),
    external_review_packet: z.boolean(),
  }),
});

export const AgentRuntimeSchema = z.enum(["demo", "raw-gemini", "managed-agent"]);
export const LaneStatusSchema = z.enum(["queued", "running", "done", "blocked"]);

export const LaneStateSchema = z.object({
  id: z.enum(["intake", "policy", "drafting", "voice", "tracking"]),
  label: z.string(),
  status: LaneStatusSchema,
  detail: z.string(),
  runtime: AgentRuntimeSchema,
});

export const DemoRunResultSchema = z.object({
  run_id: z.string(),
  runtime: AgentRuntimeSchema,
  lanes: z.array(LaneStateSchema),
  denial: DenialLetterSchema,
  policy: PolicyMatchSchema,
  appeal: AppealLetterSchema,
  voice_script: VoiceScriptSchema,
  call_result: CallResultSchema.nullable(),
  tracking: TrackingPlanSchema.nullable(),
  notice: z.string(),
});

export type DenialLetter = z.infer<typeof DenialLetterSchema>;
export type PolicyMatch = z.infer<typeof PolicyMatchSchema>;
export type AppealLetter = z.infer<typeof AppealLetterSchema>;
export type VoiceScript = z.infer<typeof VoiceScriptSchema>;
export type CallResult = z.infer<typeof CallResultSchema>;
export type TrackingPlan = z.infer<typeof TrackingPlanSchema>;
export type AgentRuntime = z.infer<typeof AgentRuntimeSchema>;
export type LaneState = z.infer<typeof LaneStateSchema>;
export type DemoRunResult = z.infer<typeof DemoRunResultSchema>;

export const geminiJsonSchemas = {
  denial: {
    type: "object",
    properties: {
      patient_name_redacted: { type: "string" },
      member_id: { type: "string" },
      insurer: { type: "string" },
      plan_name: { type: "string" },
      service_or_drug: { type: "string" },
      denial_reason_code: { type: "string" },
      denial_reason_text: { type: "string" },
      cited_policy_section: { type: "string" },
      appeal_deadline_iso: { type: "string" },
      contact_phone: { type: "string" },
      raw_text: { type: "string" },
    },
    required: [
      "patient_name_redacted",
      "member_id",
      "insurer",
      "plan_name",
      "service_or_drug",
      "denial_reason_code",
      "denial_reason_text",
      "cited_policy_section",
      "appeal_deadline_iso",
      "contact_phone",
      "raw_text",
    ],
  },
  policy: {
    type: "object",
    properties: {
      policy_id: { type: "string" },
      policy_title: { type: "string" },
      source_url: { type: "string" },
      clinical_criteria: { type: "array", items: { type: "string" } },
      pulled_clauses: {
        type: "array",
        items: {
          type: "object",
          properties: { text: { type: "string" }, page: { type: "integer" } },
          required: ["text", "page"],
        },
      },
      guideline_refs: {
        type: "array",
        items: {
          type: "object",
          properties: { source: { type: "string" }, citation: { type: "string" } },
          required: ["source", "citation"],
        },
      },
    },
    required: ["policy_id", "policy_title", "source_url", "clinical_criteria", "pulled_clauses", "guideline_refs"],
  },
  appeal: {
    type: "object",
    properties: {
      to_address: { type: "string" },
      subject: { type: "string" },
      body_markdown: { type: "string" },
      citations: {
        type: "array",
        items: {
          type: "object",
          properties: { source: { type: "string" }, claim: { type: "string" } },
          required: ["source", "claim"],
        },
      },
      short_summary_for_voice: { type: "string" },
      win_probability: { type: "number" },
    },
    required: ["to_address", "subject", "body_markdown", "citations", "short_summary_for_voice", "win_probability"],
  },
  voice: {
    type: "object",
    properties: {
      call_goal: { type: "string" },
      opening_line: { type: "string" },
      verification_fields: {
        type: "object",
        properties: {
          patient_name_redacted: { type: "string" },
          member_id_last4: { type: "string" },
          service_or_drug: { type: "string" },
          insurer: { type: "string" },
        },
        required: ["patient_name_redacted", "member_id_last4", "service_or_drug", "insurer"],
      },
      ivr_strategy: { type: "array", items: { type: "string" } },
      appeal_summary_30_sec: { type: "string" },
      forbidden_phrases: { type: "array", items: { type: "string" } },
      max_call_duration_sec: { type: "integer" },
    },
    required: ["call_goal", "opening_line", "verification_fields", "ivr_strategy", "appeal_summary_30_sec", "forbidden_phrases", "max_call_duration_sec"],
  },
} as const;
