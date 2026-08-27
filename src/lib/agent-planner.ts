import { getManagedAgentStatus, runManagedAgentJson } from '@/lib/managed-agent';

export const PLANNER_SCHEMA = {
  type: 'object',
  properties: {
    sequence: { type: 'array', items: { type: 'string' } },
    approval_required_before_voice: { type: 'boolean' },
    administrative_only: { type: 'boolean' },
  },
  required: ['sequence', 'approval_required_before_voice', 'administrative_only'],
};

export type PlannerOutput = {
  sequence: string[];
  approval_required_before_voice: boolean;
  administrative_only: boolean;
};

export async function planRun() {
  const status = getManagedAgentStatus();
  if (!status.enabled) {
    return { runtime: 'typed-lane-fallback', managed_agent_enabled: false } as const;
  }

  if (!status.configured) {
    return {
      runtime: 'typed-lane-fallback',
      managed_agent_enabled: true,
      fallback_reason: status.reason,
    } as const;
  }

  try {
    const planner = await runManagedAgentJson<PlannerOutput>({
      lane: 'planner',
      systemInstruction: 'You are the PriorAuth Advocate orchestration planner. This system performs administrative advocacy only, never medical advice. Return the typed execution order and safety gates for a denial intake, policy retrieval, evidence verification, appeal drafting, human approval, voice filing, and tracking run.',
      input: 'Plan the PriorAuth Advocate run. The voice action must occur only after human approval. No diagnosis, treatment, dosage, or eligibility decision is allowed.',
      responseSchema: PLANNER_SCHEMA,
    });
    return {
      runtime: 'antigravity-managed',
      managed_agent_enabled: true,
      interaction_id: planner.interaction_id,
      agent_id: planner.agent_id,
      model: planner.model,
      plan: planner.data,
    } as const;
  } catch (error) {
    return {
      runtime: 'typed-lane-fallback',
      managed_agent_enabled: true,
      fallback_reason: error instanceof Error ? error.message : 'Antigravity planner failed',
    } as const;
  }
}
