import test from 'node:test';
import assert from 'node:assert/strict';
import { MOCK_APPEAL_LETTER, MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH } from './fallback-data';
import { buildEvidenceLedger, verifyAppeal } from './evidence';

test('builds source-backed evidence for the denial and policy', () => {
  const evidence = buildEvidenceLedger(MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH);
  assert.ok(evidence.some((item) => item.id === 'denial-reason'));
  assert.ok(evidence.some((item) => item.id === 'denial-deadline'));
  assert.ok(evidence.some((item) => item.source === 'policy'));
});

test('requires citations and flags unsafe or predictive language', () => {
  const evidence = buildEvidenceLedger(MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH);
  const quality = verifyAppeal(MOCK_APPEAL_LETTER, evidence);
  assert.equal(quality.human_review_required, true);
  assert.equal(quality.every_claim_cited, true);
  assert.equal(quality.warnings.some((warning) => warning.includes('win probability')), false);
});
