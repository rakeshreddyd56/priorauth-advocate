import { z } from 'zod';

export const DenialLetterSchema = z.object({
  patient_name_redacted: z.string().nullable(),
  member_id: z.string().nullable(),
  insurer: z.string().nullable(),
  plan_name: z.string().nullable(),
  service_or_drug: z.string().nullable(),
  denial_reason_code: z.string().nullable(),
  denial_reason_text: z.string().nullable(),
  cited_policy_section: z.string().nullable(),
  appeal_deadline_iso: z.string().nullable(),
  contact_phone: z.string().nullable(),
  raw_text: z.string(),
  // Extended metadata for Live v2
  confidences: z.object({
    patient_name_redacted: z.number().nullable(),
    member_id: z.number().nullable(),
    insurer: z.number().nullable(),
    plan_name: z.number().nullable(),
    service_or_drug: z.number().nullable(),
    denial_reason_code: z.number().nullable(),
    denial_reason_text: z.number().nullable(),
    cited_policy_section: z.number().nullable(),
    appeal_deadline_iso: z.number().nullable(),
    contact_phone: z.number().nullable()
  }).optional()
});

export type DenialLetter = z.infer<typeof DenialLetterSchema>;

export const PolicyMatchSchema = z.object({
  policy_id: z.string(),
  policy_title: z.string(),
  source_url: z.string(),
  clinical_criteria: z.array(z.string()),
  pulled_clauses: z.array(z.object({
    text: z.string(),
    page: z.number()
  })),
  guideline_refs: z.array(z.object({
    source: z.string(),
    citation: z.string()
  }))
});

export type PolicyMatch = z.infer<typeof PolicyMatchSchema>;

export const AppealLetterSchema = z.object({
  to_address: z.string(),
  subject: z.string(),
  body_markdown: z.string(),
  citations: z.array(z.object({
    source: z.string(),
    claim: z.string(),
    page: z.number().int().positive().nullable().optional(),
    evidence_id: z.string().nullable().optional(),
  })),
  short_summary_for_voice: z.string()
});

export type AppealLetter = z.infer<typeof AppealLetterSchema>;

export const VoiceScriptSchema = z.object({
  call_goal: z.string(),
  opening_line: z.string(),
  verification_fields: z.object({
    patient_name_redacted: z.string().nullable(),
    member_id_last4: z.string().nullable(),
    service_or_drug: z.string().nullable(),
    insurer: z.string().nullable()
  }),
  ivr_strategy: z.array(z.string()),
  appeal_summary_30_sec: z.string(),
  forbidden_phrases: z.array(z.string()),
  max_call_duration_sec: z.number()
});

export type VoiceScript = z.infer<typeof VoiceScriptSchema>;

export const CallResultSchema = z.object({
  call_sid: z.string(),
  conversation_id: z.string(),
  duration_sec: z.number(),
  transcript_segments: z.array(z.object({
    speaker: z.enum(["agent", "ivr", "rep", "system"]),
    text: z.string(),
    t: z.number()
  })),
  confirmation_number: z.string().nullable(),
  status: z.enum(["filed", "callback_required", "failed"])
});

export type CallResult = z.infer<typeof CallResultSchema>;

export const TrackingPlanSchema = z.object({
  run_id: z.string(),
  filed_at_iso: z.string(),
  appeal_deadline_iso: z.string(),
  next_action_iso: z.string(),
  followups: z.array(z.object({
    at_iso: z.string(),
    task: z.enum(["status_call", "fax_refile", "state_complaint", "external_review_packet"]),
    owner: z.enum(["n8n", "user"]),
    status: z.enum(["scheduled", "waiting", "done", "blocked"])
  })),
  escalation_ready: z.object({
    state_complaint: z.boolean(),
    external_review_packet: z.boolean()
  })
});

export type TrackingPlan = z.infer<typeof TrackingPlanSchema>;

export const EvidenceItemSchema = z.object({
  id: z.string(),
  source: z.enum(['denial', 'policy']),
  document_id: z.string(),
  page: z.number().int().positive(),
  quote: z.string().min(1),
  normalized_fact: z.string().min(1),
  needs_review: z.boolean(),
});

export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const DocumentQualitySchema = z.object({
  required_fields_present: z.boolean(),
  policy_clause_located: z.boolean(),
  appeal_deadline_found: z.boolean(),
  every_claim_cited: z.boolean(),
  human_review_required: z.boolean(),
  warnings: z.array(z.string()),
});

export type DocumentQuality = z.infer<typeof DocumentQualitySchema>;

export const RunEventSchema = z.object({
  id: z.string(),
  at_iso: z.string(),
  type: z.enum([
    'case_created',
    'document_received',
    'intake_completed',
    'policy_matched',
    'evidence_verified',
    'draft_completed',
    'approval_requested',
    'approved',
    'call_started',
    'call_filed',
    'tracking_armed',
    'run_failed',
  ]),
  label: z.string(),
  detail: z.string(),
});

export type RunEvent = z.infer<typeof RunEventSchema>;

export const CaseRunSchema = z.object({
  run_id: z.string(),
  case_id: z.string(),
  mode: z.enum(['replay', 'live']),
  status: z.enum(['queued', 'running', 'review', 'approved', 'filed', 'failed']),
  evidence: z.array(EvidenceItemSchema),
  quality: DocumentQualitySchema,
  appeal_letter: AppealLetterSchema.nullable(),
  approval: z.object({ approved_at: z.string(), approved_by: z.string() }).nullable(),
  call_result: CallResultSchema.nullable(),
  tracking_plan: TrackingPlanSchema.nullable(),
  events: z.array(RunEventSchema),
  created_at_iso: z.string(),
  updated_at_iso: z.string(),
});

export type CaseRun = z.infer<typeof CaseRunSchema>;
