import test from 'node:test';
import assert from 'node:assert/strict';
import { MOCK_APPEAL_LETTER, MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH } from './fallback-data';
import { buildEvidenceLedger, verifyAppeal } from './evidence';
import { approveRun, createCase, createRun } from './run-store';

test('approval is a real state transition', () => {
  const evidence = buildEvidenceLedger(MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH);
  const caseRecord = createCase(MOCK_DENIAL_LETTER.raw_text);
  const run = createRun({ case_id: caseRecord.case_id, mode: 'replay', evidence, quality: verifyAppeal(MOCK_APPEAL_LETTER, evidence), appeal_letter: MOCK_APPEAL_LETTER });
  assert.equal(run.status, 'review');
  const approved = approveRun(run.run_id);
  assert.equal(approved?.status, 'approved');
  assert.ok(approved?.approval?.approved_at);
});
