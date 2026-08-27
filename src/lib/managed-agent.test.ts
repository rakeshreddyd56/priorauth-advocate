import test from 'node:test';
import assert from 'node:assert/strict';
import { getManagedAgentStatus, parseManagedAgentOutput } from './managed-agent';

test('managed-agent status is explicit when disabled or missing credentials', () => {
  const previousEnabled = process.env.MANAGED_AGENTS_ENABLED;
  const previousKey = process.env.GEMINI_API_KEY;

  delete process.env.MANAGED_AGENTS_ENABLED;
  delete process.env.GEMINI_API_KEY;
  const status = getManagedAgentStatus();

  assert.equal(status.enabled, false);
  assert.equal(status.configured, false);
  assert.match(status.agent_id, /antigravity-preview/);

  if (previousEnabled === undefined) delete process.env.MANAGED_AGENTS_ENABLED;
  else process.env.MANAGED_AGENTS_ENABLED = previousEnabled;
  if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = previousKey;
});

test('managed-agent output parser accepts fenced JSON and output_text', () => {
  const parsed = parseManagedAgentOutput<{ ok: boolean }>({ output_text: '```json\n{"ok":true}\n```' });
  assert.deepEqual(parsed, { ok: true });
});
