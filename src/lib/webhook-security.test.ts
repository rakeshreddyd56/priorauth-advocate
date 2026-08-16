import test from 'node:test';
import assert from 'node:assert/strict';
import { signWebhookPayload, verifyWebhookSignature } from './webhook-security';

test('accepts a valid HMAC webhook signature', () => {
  const body = JSON.stringify({ run_id: 'run-test', status: 'filed' });
  const signature = signWebhookPayload(body, 'test-secret');
  assert.equal(verifyWebhookSignature(body, `sha256=${signature}`, 'test-secret'), true);
});

test('rejects missing, malformed, and mismatched webhook signatures', () => {
  const body = '{"ok":true}';
  assert.equal(verifyWebhookSignature(body, null, 'test-secret'), false);
  assert.equal(verifyWebhookSignature(body, 'not-a-signature', 'test-secret'), false);
  assert.equal(verifyWebhookSignature(body, signWebhookPayload(body, 'wrong-secret'), 'test-secret'), false);
});
