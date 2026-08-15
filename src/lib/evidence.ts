import { randomUUID } from 'node:crypto';
import {
  AppealLetterSchema,
  DenialLetterSchema,
  EvidenceItemSchema,
  PolicyMatchSchema,
  type AppealLetter,
  type DenialLetter,
  type DocumentQuality,
  type EvidenceItem,
  type PolicyMatch,
  type RunEvent,
} from './schemas';

const FORBIDDEN_LANGUAGE = [
  'win probability',
  'i recommend',
  'you should take',
  'treatment recommendation',
  'medical advice',
  'diagnose',
  'dosage guidance',
];

function excerpt(value: string | null | undefined, fallback: string) {
  const text = (value || '').trim();
  return text ? text.slice(0, 500) : fallback;
}

export function buildEvidenceLedger(denialInput: DenialLetter, policyInput: PolicyMatch): EvidenceItem[] {
  const denial = DenialLetterSchema.parse(denialInput);
  const policy = PolicyMatchSchema.parse(policyInput);
  const evidence: EvidenceItem[] = [];

  if (denial.denial_reason_text) {
    evidence.push({
      id: 'denial-reason',
      source: 'denial',
      document_id: 'denial-notice',
      page: 1,
      quote: excerpt(denial.denial_reason_text, 'Denial reason was not supplied.'),
      normalized_fact: 'The denial notice states the administrative reason for the adverse decision.',
      needs_review: false,
    });
  }

  if (denial.appeal_deadline_iso) {
    evidence.push({
      id: 'denial-deadline',
      source: 'denial',
      document_id: 'denial-notice',
      page: 1,
      quote: `Appeal deadline: ${denial.appeal_deadline_iso}`,
      normalized_fact: 'The denial notice contains an appeal deadline.',
      needs_review: false,
    });
  }

  if (denial.cited_policy_section) {
    evidence.push({
      id: 'denial-policy-reference',
      source: 'denial',
      document_id: 'denial-notice',
      page: 1,
      quote: denial.cited_policy_section,
      normalized_fact: 'The denial notice identifies a policy section for review.',
      needs_review: false,
    });
  }

  policy.pulled_clauses.forEach((clause, index) => {
    evidence.push({
      id: `policy-${index + 1}`,
      source: 'policy',
      document_id: policy.policy_id,
      page: Math.max(1, clause.page),
      quote: clause.text,
      normalized_fact: 'The reviewed policy contains this quoted clause.',
      needs_review: !clause.text.trim(),
    });
  });

  return evidence.map((item) => EvidenceItemSchema.parse(item));
}

export function verifyAppeal(appealInput: AppealLetter, evidence: EvidenceItem[]): DocumentQuality {
  const appeal = AppealLetterSchema.parse(appealInput);
  const warnings: string[] = [];
  const lowerBody = `${appeal.body_markdown} ${appeal.short_summary_for_voice}`.toLowerCase();

  for (const phrase of FORBIDDEN_LANGUAGE) {
    if (lowerBody.includes(phrase)) warnings.push(`Forbidden language detected: ${phrase}`);
  }

  const linkedClaims = appeal.citations.filter((citation) => {
    if (citation.evidence_id && evidence.some((item) => item.id === citation.evidence_id)) return true;
    return evidence.some((item) =>
      citation.source.toLowerCase().includes(item.document_id.toLowerCase()) ||
      item.quote.toLowerCase().includes(citation.claim.toLowerCase().slice(0, 24)),
    );
  });

  if (appeal.citations.length === 0) warnings.push('The appeal has no source citations.');
  if (linkedClaims.length !== appeal.citations.length) warnings.push('One or more appeal citations could not be linked to the evidence ledger.');
  if (evidence.length === 0) warnings.push('No denial or policy evidence was available.');

  return {
    required_fields_present: evidence.some((item) => item.id === 'denial-reason') && evidence.some((item) => item.id === 'denial-deadline'),
    policy_clause_located: evidence.some((item) => item.source === 'policy'),
    appeal_deadline_found: evidence.some((item) => item.id === 'denial-deadline'),
    every_claim_cited: appeal.citations.length > 0 && linkedClaims.length === appeal.citations.length,
    human_review_required: true,
    warnings,
  };
}

export function buildReplayEvidence(): EvidenceItem[] {
  return buildEvidenceLedger(
    {
      patient_name_redacted: 'R. R.',
      member_id: '5821',
      insurer: 'Aetna PPO',
      plan_name: 'Aetna Choice PPO',
      service_or_drug: 'Humira (adalimumab)',
      denial_reason_code: 'PA-MED-NECESSITY',
      denial_reason_text: 'The submitted records do not establish the documentation requirement described in Medical Policy 0341.',
      cited_policy_section: 'Aetna Medical Policy 0341',
      appeal_deadline_iso: '2026-11-14',
      contact_phone: '+18005550142',
      raw_text: 'Synthetic denial notice for replay.',
    },
    {
      policy_id: 'AET-CPB-0341',
      policy_title: 'Aetna Clinical Policy Bulletin 0341',
      source_url: 'https://www.aetna.com/cpb/medical/data/300_399/0341.html',
      clinical_criteria: [],
      pulled_clauses: [{ text: 'The policy contains a documentation criterion for the requested service.', page: 1 }],
      guideline_refs: [],
    },
  );
}

export function createEvent(type: RunEvent['type'], label: string, detail: string): RunEvent {
  return { id: randomUUID(), at_iso: new Date().toISOString(), type, label, detail };
}
