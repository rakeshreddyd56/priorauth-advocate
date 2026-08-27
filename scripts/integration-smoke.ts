#!/usr/bin/env node
import 'dotenv/config';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:3000';
const SAMPLE = 'synthetic denial for integration smoke test';

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const text = await response.text();
  let body: any = null;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: response.status, headers: response.headers, body };
}

function assertCase(condition: unknown, label: string, detail?: string) {
  if (!condition) throw new Error(`${label}${detail ? `: ${detail}` : ''}`);
  console.log(`PASS  ${label}`);
}

async function main() {
  console.log(`\nIntegration smoke — ${BASE}`);

  const emptyCase = await request('/api/cases', { method: 'POST', body: JSON.stringify({}) });
  assertCase(emptyCase.status === 400, 'rejects empty case');

  const caseResponse = await request('/api/cases', {
    method: 'POST',
    body: JSON.stringify({ raw_text: SAMPLE, filename: 'integration-smoke.txt' }),
  });
  assertCase(caseResponse.status === 201 && caseResponse.body.case_id, 'creates a case');
  const caseId = caseResponse.body.case_id;

  const documentResponse = await request(`/api/cases/${caseId}/documents`, {
    method: 'POST',
    body: JSON.stringify({ filename: 'synthetic-denial.pdf', mime_type: 'application/pdf', size_bytes: 2048 }),
  });
  assertCase(documentResponse.status === 201 && documentResponse.body.document_id, 'stores document metadata');

  const invalidRun = await request(`/api/cases/${caseId}/runs`, { method: 'POST', body: JSON.stringify({}) });
  assertCase(invalidRun.status === 400, 'rejects malformed run');

  const intake = await request('/api/run/intake', { method: 'POST', body: JSON.stringify({ useSample: true }) });
  const policy = await request('/api/run/policy', { method: 'POST', body: JSON.stringify(intake.body) });
  const verify = await request('/api/run/verify', { method: 'POST', body: JSON.stringify({ denial: intake.body, policy: policy.body }) });
  const draft = await request('/api/run/draft', { method: 'POST', body: JSON.stringify({ denial: intake.body, policy: policy.body }) });
  const finalVerify = await request('/api/run/verify', { method: 'POST', body: JSON.stringify({ denial: intake.body, policy: policy.body, appeal: draft.body }) });
  assertCase(intake.status === 200 && policy.status === 200 && verify.status === 200 && draft.status === 200 && finalVerify.body.quality.every_claim_cited, 'agent contracts compose');

  const runResponse = await request(`/api/cases/${caseId}/runs`, {
    method: 'POST',
    body: JSON.stringify({ mode: 'replay', evidence: finalVerify.body.evidence, quality: finalVerify.body.quality, appeal_letter: draft.body }),
  });
  assertCase(runResponse.status === 201 && runResponse.body.status === 'review', 'persists review run');
  const runId = runResponse.body.run_id;

  const preApprovalCall = await request('/api/call/simulate', { method: 'POST', body: JSON.stringify({ run_id: runId }) });
  assertCase(preApprovalCall.status === 409, 'blocks filing before approval');

  const preApprovalSignedUrl = await request(`/api/call/signed-url?run_id=${encodeURIComponent(runId)}`);
  assertCase(preApprovalSignedUrl.status === 409, 'blocks signed URL before approval');

  const timelineBefore = await request(`/api/runs/${runId}/timeline`);
  assertCase(timelineBefore.status === 200 && timelineBefore.body.status === 'review', 'exposes review timeline');

  const approved = await request(`/api/runs/${runId}/approve`, { method: 'POST', body: JSON.stringify({ approved_by: 'integration-smoke' }) });
  assertCase(approved.status === 200 && approved.body.status === 'approved', 'approval transition succeeds');

  const liveCredentialsPresent = Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_AGENT_ID && process.env.ELEVENLABS_PHONE_NUMBER_ID);
  if (!liveCredentialsPresent) {
    const liveCallFallback = await request(`/api/runs/${runId}/call`, {
      method: 'POST',
      body: JSON.stringify({ voiceScript: {}, denialLetter: { contact_phone: '+18005550142' } }),
    });
    assertCase(liveCallFallback.status === 200 && liveCallFallback.body.live === false, 'live call degrades without credentials');
    const signedUrlFallback = await request(`/api/call/signed-url?run_id=${encodeURIComponent(runId)}`);
    assertCase(signedUrlFallback.status === 503, 'signed URL exposes missing live credentials');
  } else {
    console.log('SKIP  live call side-effect probe (ElevenLabs credentials are configured)');
  }

  const simulatedCall = await request('/api/call/simulate', { method: 'POST', body: JSON.stringify({ run_id: runId, conversation_id: `integration-${runId}` }) });
  assertCase(simulatedCall.status === 200 && simulatedCall.body.callResult.confirmation_number === 'A4-7821', 'simulated filing returns confirmation');

  const duplicateCall = await request('/api/call/simulate', { method: 'POST', body: JSON.stringify({ run_id: runId, conversation_id: `integration-duplicate-${runId}` }) });
  assertCase(duplicateCall.status === 200 && duplicateCall.body.mode === 'simulated-replay', 'duplicate filing is idempotent');

  const callStatus = await request(`/api/call/status?id=${encodeURIComponent(simulatedCall.body.callResult.conversation_id)}`);
  assertCase(callStatus.status === 200 && callStatus.body.status === 'completed', 'call status is retrievable');

  const filedRun = await request(`/api/runs/${runId}`);
  assertCase(filedRun.status === 200 && filedRun.body.status === 'filed' && filedRun.body.tracking_plan?.followups?.length === 3, 'filed run has tracking plan');

  const malformedN8n = await request('/api/webhooks/n8n', { method: 'POST', body: '{' });
  assertCase(malformedN8n.status === 400, 'rejects malformed n8n payload');

  const validN8n = await request('/api/webhooks/n8n', { method: 'POST', body: JSON.stringify(filedRun.body.tracking_plan) });
  assertCase(validN8n.status === 200 && validN8n.body.acknowledged === true, 'accepts valid n8n TrackingPlan');

  const aliasHealth = await request('/api/tracking/webhook');
  assertCase(aliasHealth.status === 200 && aliasHealth.body.ok === true, 'legacy tracking webhook remains available');

  const demoOrchestrator = await request('/api/run/demo', { method: 'POST', body: JSON.stringify({ useSample: true }) });
  assertCase(demoOrchestrator.status === 200 && demoOrchestrator.body.voiceScript?.data?.opening_line && demoOrchestrator.body.evidence?.quality?.every_claim_cited === true, 'demo orchestrator returns final citation quality');

  console.log(`PASS  run ${runId} completed end to end\n`);
}

void main().catch((error) => {
  console.error(`FAIL  ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
