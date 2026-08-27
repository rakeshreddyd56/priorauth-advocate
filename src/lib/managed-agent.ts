import { GoogleGenAI } from '@google/genai';

export const ANTIGRAVITY_AGENT_ID = process.env.ANTIGRAVITY_AGENT_ID || 'antigravity-preview-05-2026';
export const MANAGED_AGENT_MODEL = process.env.MANAGED_AGENT_MODEL || 'gemini-3.5-flash';

export type ManagedAgentStatus = {
  enabled: boolean;
  configured: boolean;
  agent_id: string;
  model: string;
  reason?: string;
};

export type ManagedAgentResult<T> = {
  data: T;
  interaction_id: string;
  agent_id: string;
  model: string;
  status: string;
};

type ManagedAgentOptions = {
  lane: string;
  systemInstruction: string;
  input: string;
  responseSchema: Record<string, unknown>;
  timeoutMs?: number;
};

export function getManagedAgentStatus(): ManagedAgentStatus {
  const enabled = process.env.MANAGED_AGENTS_ENABLED === '1';
  const configured = Boolean(process.env.GEMINI_API_KEY);

  return {
    enabled,
    configured,
    agent_id: ANTIGRAVITY_AGENT_ID,
    model: MANAGED_AGENT_MODEL,
    ...(enabled && !configured
      ? { reason: 'GEMINI_API_KEY is required for the Gemini Interactions API.' }
      : undefined),
  };
}

export function isManagedAgentEnabled() {
  const status = getManagedAgentStatus();
  return status.enabled && status.configured;
}

function parseJson<T>(text: string): T {
  const normalized = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(normalized) as T;
}

export function parseManagedAgentOutput<T>(interaction: unknown): T {
  const value = interaction as {
    output_text?: string;
    outputs?: Array<{ type?: string; text?: string; content?: string }>;
  };
  const outputText = value.output_text || value.outputs?.find((output) => output.type === 'text')?.text || value.outputs?.find((output) => output.content)?.content;
  if (!outputText) throw new Error('Antigravity interaction returned no text output.');
  return parseJson<T>(outputText);
}

export async function runManagedAgentJson<T>({
  lane,
  systemInstruction,
  input,
  responseSchema,
  timeoutMs = 120_000,
}: ManagedAgentOptions): Promise<ManagedAgentResult<T>> {
  if (!isManagedAgentEnabled()) {
    throw new Error(`Antigravity is not configured for ${lane}. Set MANAGED_AGENTS_ENABLED=1 and GEMINI_API_KEY.`);
  }

  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const interaction = await client.interactions.create({
    agent: ANTIGRAVITY_AGENT_ID,
    agent_config: {
      type: 'antigravity',
      model: MANAGED_AGENT_MODEL,
    },
    environment: 'remote',
    input,
    system_instruction: `${systemInstruction}\n\nReturn only valid JSON. Do not include Markdown fences or commentary.`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: responseSchema,
    },
    store: true,
  } as never, { timeout: timeoutMs });

  const result = interaction as { id?: string; status?: string };
  if (!result.id) throw new Error(`Antigravity ${lane} interaction did not return an interaction id.`);
  if (result.status && result.status !== 'completed') {
    throw new Error(`Antigravity ${lane} interaction ended with status ${result.status}.`);
  }

  return {
    data: parseManagedAgentOutput<T>(interaction),
    interaction_id: result.id,
    agent_id: ANTIGRAVITY_AGENT_ID,
    model: MANAGED_AGENT_MODEL,
    status: result.status || 'completed',
  };
}
