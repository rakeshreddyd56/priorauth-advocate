import {
  AppealLetterSchema,
  DenialLetterSchema,
  PolicyMatchSchema,
  VoiceScriptSchema,
  type AppealLetter,
  type DenialLetter,
  type PolicyMatch,
  type VoiceScript,
} from "./contracts";
import { demoAppeal, demoDenial, demoPolicy, demoVoiceScript } from "./demo-data";
import { runStructuredAgent, schema } from "./gemini";
import { draftingPrompt, intakePrompt, policyPrompt, voicePrompt } from "./prompts";

export async function runIntake(rawText = demoDenial.raw_text) {
  const result = await runStructuredAgent<DenialLetter>({
    agentName: "intake",
    prompt: intakePrompt + rawText,
    schema: schema.denial,
    fallback: demoDenial,
  });
  return { ...result, value: DenialLetterSchema.parse(result.value) };
}

export async function runPolicy(denial: DenialLetter | string) {
  const input = typeof denial === "string"
    ? { denial_text: denial }
    : { denial, denial_text: denial.raw_text };
  const result = await runStructuredAgent<PolicyMatch>({
    agentName: "policy",
    prompt: policyPrompt + JSON.stringify({ ...input, policy_corpus: demoPolicy }),
    schema: schema.policy,
    fallback: demoPolicy,
  });
  return { ...result, value: PolicyMatchSchema.parse(result.value) };
}

export async function runDrafting(denial: DenialLetter, policy: PolicyMatch) {
  const result = await runStructuredAgent<AppealLetter>({
    agentName: "drafting",
    prompt: draftingPrompt + JSON.stringify({ denial, policy }),
    schema: schema.appeal,
    fallback: demoAppeal,
  });
  return { ...result, value: AppealLetterSchema.parse(result.value) };
}

export async function runVoicePrep(denial: DenialLetter, appeal: AppealLetter) {
  const result = await runStructuredAgent<VoiceScript>({
    agentName: "voice-prep",
    prompt: voicePrompt + JSON.stringify({ denial, appeal }),
    schema: schema.voice,
    fallback: demoVoiceScript,
  });
  return { ...result, value: VoiceScriptSchema.parse(result.value) };
}
