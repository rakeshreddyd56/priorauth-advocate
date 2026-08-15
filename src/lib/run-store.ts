import { randomUUID } from 'node:crypto';
import { CaseRunSchema, type AppealLetter, type CaseRun, type CallResult, type DocumentQuality, type EvidenceItem, type TrackingPlan } from './schemas';
import { createEvent } from './evidence';

export type CaseRecord = {
  case_id: string;
  filename: string;
  raw_text: string;
  created_at_iso: string;
  document_id: string;
};

declare global {
  // eslint-disable-next-line no-var
  var __priorAuthCases: Map<string, CaseRecord> | undefined;
  // eslint-disable-next-line no-var
  var __priorAuthRuns: Map<string, CaseRun> | undefined;
}

const cases = globalThis.__priorAuthCases ?? (globalThis.__priorAuthCases = new Map());
const runs = globalThis.__priorAuthRuns ?? (globalThis.__priorAuthRuns = new Map());

export function createCase(rawText: string, filename = 'denial-notice.txt') {
  const now = new Date().toISOString();
  const record: CaseRecord = {
    case_id: `case-${randomUUID().slice(0, 8)}`,
    filename,
    raw_text: rawText,
    created_at_iso: now,
    document_id: `doc-${randomUUID().slice(0, 8)}`,
  };
  cases.set(record.case_id, record);
  void persistDocument(record);
  return record;
}

export function getCase(caseId: string) {
  return cases.get(caseId);
}

export function createRun(input: {
  case_id: string;
  mode: 'replay' | 'live';
  evidence: EvidenceItem[];
  quality: DocumentQuality;
  appeal_letter: AppealLetter;
}) {
  const now = new Date().toISOString();
  const run = CaseRunSchema.parse({
    run_id: `run-${randomUUID().slice(0, 8)}`,
    case_id: input.case_id,
    mode: input.mode,
    status: 'review',
    evidence: input.evidence,
    quality: input.quality,
    appeal_letter: input.appeal_letter,
    approval: null,
    call_result: null,
    tracking_plan: null,
    events: [
      createEvent('case_created', 'Case created', 'A synthetic denial is ready for administrative review.'),
      createEvent('evidence_verified', 'Evidence ledger verified', `${input.evidence.length} source-backed items are available.`),
      createEvent('draft_completed', 'Appeal packet drafted', 'Every draft claim must be reviewed before filing.'),
      createEvent('approval_requested', 'Human approval requested', 'Voice filing is locked until the packet is approved.'),
    ],
    created_at_iso: now,
    updated_at_iso: now,
  });
  runs.set(run.run_id, run);
  void persistRun(run);
  return run;
}

export function getRun(runId: string) {
  return runs.get(runId);
}

export function saveRun(input: CaseRun) {
  const run = CaseRunSchema.parse({ ...input, updated_at_iso: new Date().toISOString() });
  runs.set(run.run_id, run);
  void persistRun(run);
  return run;
}

export async function getRunDurable(runId: string) {
  const cached = getRun(runId);
  if (cached) return cached;
  if (process.env.FIRESTORE_ENABLED !== '1' || !process.env.GOOGLE_PROJECT_ID) return undefined;
  try {
    const { Firestore } = await import('@google-cloud/firestore');
    const firestore = new Firestore({ projectId: process.env.GOOGLE_PROJECT_ID, ignoreUndefinedProperties: true });
    const snapshot = await firestore.collection(process.env.FIRESTORE_COLLECTION ?? 'priorauth-runs').doc(runId).get();
    if (!snapshot.exists) return undefined;
    const run = CaseRunSchema.parse(snapshot.data());
    runs.set(run.run_id, run);
    return run;
  } catch (error) {
    console.error('Durable run lookup unavailable:', error instanceof Error ? error.message : error);
    return undefined;
  }
}

async function persistRun(run: CaseRun) {
  if (process.env.FIRESTORE_ENABLED !== '1' || !process.env.GOOGLE_PROJECT_ID) return;
  try {
    const { Firestore } = await import('@google-cloud/firestore');
    const firestore = new Firestore({ projectId: process.env.GOOGLE_PROJECT_ID, ignoreUndefinedProperties: true });
    await firestore.collection(process.env.FIRESTORE_COLLECTION ?? 'priorauth-runs').doc(run.run_id).set(run);
  } catch (error) {
    console.error('Durable run persistence unavailable; memory state retained:', error instanceof Error ? error.message : error);
  }
}

async function persistDocument(record: CaseRecord) {
  if (process.env.FIRESTORE_ENABLED !== '1' || !process.env.GOOGLE_PROJECT_ID) return;
  try {
    const { Firestore } = await import('@google-cloud/firestore');
    const firestore = new Firestore({ projectId: process.env.GOOGLE_PROJECT_ID, ignoreUndefinedProperties: true });
    await firestore.collection(process.env.FIRESTORE_CASE_COLLECTION ?? 'priorauth-cases').doc(record.case_id).set(record);
  } catch (error) {
    console.error('Durable case persistence unavailable; memory state retained:', error instanceof Error ? error.message : error);
  }
}

export function approveRun(runId: string, approvedBy = 'demo-reviewer') {
  const run = getRun(runId);
  if (!run) return null;
  if (run.status !== 'review') return run;
  return saveRun({
    ...run,
    status: 'approved',
    approval: { approved_at: new Date().toISOString(), approved_by: approvedBy },
    events: [...run.events, createEvent('approved', 'Packet approved', 'Human review unlocked the filing action.')],
  });
}

export async function approveRunDurable(runId: string, approvedBy = 'demo-reviewer') {
  const run = await getRunDurable(runId);
  if (!run) return null;
  return approveRun(run.run_id, approvedBy);
}

export function attachCall(runId: string, callResult: CallResult, trackingPlan: TrackingPlan | null) {
  const run = getRun(runId);
  if (!run) return null;
  return saveRun({
    ...run,
    status: callResult.status === 'filed' ? 'filed' : 'failed',
    call_result: callResult,
    tracking_plan: trackingPlan,
    events: [
      ...run.events,
      createEvent(callResult.status === 'filed' ? 'call_filed' : 'run_failed', callResult.status === 'filed' ? 'Appeal filed' : 'Call did not file', callResult.confirmation_number ? `Confirmation ${callResult.confirmation_number}.` : 'No confirmation number was captured.'),
      ...(trackingPlan ? [createEvent('tracking_armed', 'Follow-up timeline armed', 'The administrative follow-up schedule is ready.')] : []),
    ],
  });
}

export async function attachCallDurable(runId: string, callResult: CallResult, trackingPlan: TrackingPlan | null) {
  const run = await getRunDurable(runId);
  if (!run) return null;
  return attachCall(run.run_id, callResult, trackingPlan);
}

export function runStoreSize() {
  return runs.size;
}
