#!/usr/bin/env node
import 'dotenv/config';

const BASE = process.env.TEST_BASE_URL || 'http://localhost:3000';
interface Result { lane: string; pass: boolean; ms: number; detail: string; }

async function post(url: string, body: unknown): Promise<{ status: number; body: any; ms: number }> {
  const start = Date.now();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const ms = Date.now() - start;
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json, ms };
}

async function main() {
  const results: Result[] = [];
  console.log('\nTest pipeline — base URL:', BASE);

  const intake = await post(`${BASE}/api/run/intake`, { useSample: true });
  const intakeOk = intake.status === 200 && intake.body?.insurer && intake.body?.service_or_drug;
  results.push({ lane: 'Intake', pass: !!intakeOk, ms: intake.ms, detail: intakeOk ? intake.body.service_or_drug : `status=${intake.status}` });
  if (!intakeOk) return finish(results);

  const policy = await post(`${BASE}/api/run/policy`, intake.body);
  const policyOk = policy.status === 200 && policy.body?.policy_id && Array.isArray(policy.body?.pulled_clauses);
  results.push({ lane: 'Policy', pass: !!policyOk, ms: policy.ms, detail: policyOk ? policy.body.policy_id : `status=${policy.status}` });

  const verify = await post(`${BASE}/api/run/verify`, { denial: intake.body, policy: policy.body });
  const verifyOk = verify.status === 200 && verify.body?.evidence?.length && verify.body?.quality?.policy_clause_located;
  results.push({ lane: 'Evidence Verifier', pass: !!verifyOk, ms: verify.ms, detail: verifyOk ? `${verify.body.evidence.length} items` : `status=${verify.status}` });

  const draft = await post(`${BASE}/api/run/draft`, { denial: intake.body, policy: policy.body });
  const draftOk = draft.status === 200 && draft.body?.body_markdown && !('win_probability' in (draft.body || {}));
  results.push({ lane: 'Drafting', pass: !!draftOk, ms: draft.ms, detail: draftOk ? 'source-backed packet shape' : `status=${draft.status}` });

  const finalVerify = await post(`${BASE}/api/run/verify`, { denial: intake.body, policy: policy.body, appeal: draft.body });
  const finalVerifyOk = finalVerify.status === 200 && finalVerify.body?.quality?.every_claim_cited;
  results.push({ lane: 'Citation check', pass: !!finalVerifyOk, ms: finalVerify.ms, detail: finalVerifyOk ? 'all claims linked' : `status=${finalVerify.status}` });

  const voice = await post(`${BASE}/api/run/voice-script`, { denial: intake.body, appeal: draft.body });
  const voiceOk = voice.status === 200 && voice.body?.opening_line && Array.isArray(voice.body?.ivr_strategy);
  results.push({ lane: 'Voice Prep', pass: !!voiceOk, ms: voice.ms, detail: voiceOk ? `${voice.body.ivr_strategy.length} IVR steps` : `status=${voice.status}` });

  const caseResponse = await post(`${BASE}/api/cases`, { raw_text: intake.body.raw_text, filename: 'synthetic-replay.txt' });
  const runResponse = caseResponse.body?.case_id
    ? await post(`${BASE}/api/cases/${caseResponse.body.case_id}/runs`, { mode: 'replay', evidence: finalVerify.body.evidence, quality: finalVerify.body.quality, appeal_letter: draft.body })
    : { status: 0, body: {}, ms: 0 };
  const runOk = runResponse.status === 201 && runResponse.body?.status === 'review';
  results.push({ lane: 'CaseRun', pass: !!runOk, ms: runResponse.ms, detail: runOk ? runResponse.body.run_id : `status=${runResponse.status}` });

  const approved = runOk ? await post(`${BASE}/api/runs/${runResponse.body.run_id}/approve`, { approved_by: 'pipeline-test' }) : { status: 0, body: {}, ms: 0 };
  const approvalOk = approved.status === 200 && approved.body?.status === 'approved';
  results.push({ lane: 'Approval Gate', pass: !!approvalOk, ms: approved.ms, detail: approvalOk ? 'approved' : `status=${approved.status}` });

  const call = approvalOk ? await post(`${BASE}/api/call/simulate`, { run_id: runResponse.body.run_id, conversation_id: `test-${Date.now()}` }) : { status: 0, body: {}, ms: 0 };
  const callOk = call.status === 200 && call.body?.callResult?.confirmation_number === 'A4-7821';
  results.push({ lane: 'Replay Call', pass: !!callOk, ms: call.ms, detail: callOk ? 'A4-7821' : `status=${call.status}` });

  const replay = callOk ? await post(`${BASE}/api/call/simulate`, { run_id: runResponse.body.run_id, conversation_id: `test-${Date.now()}` }) : { status: 0, body: {}, ms: 0 };
  const replayOk = replay.status === 200 && replay.body?.mode === 'simulated-replay' && replay.body?.callResult?.confirmation_number === 'A4-7821';
  results.push({ lane: 'Replay Idempotency', pass: !!replayOk, ms: replay.ms, detail: replayOk ? 'existing filing reused' : `status=${replay.status}` });

  finish(results);
}

function finish(results: Result[]) {
  console.log('\n──────────────────────────────────────────────────');
  console.log('Lane              Pass  Time     Detail');
  console.log('──────────────────────────────────────────────────');
  for (const result of results) console.log(result.lane.padEnd(18) + (result.pass ? 'OK    ' : 'FAIL  ') + `${result.ms}ms`.padEnd(9) + result.detail);
  console.log('──────────────────────────────────────────────────\n');
  process.exit(results.every((result) => result.pass) ? 0 : 1);
}

void main().catch((error) => {
  console.error('Pipeline test crashed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
