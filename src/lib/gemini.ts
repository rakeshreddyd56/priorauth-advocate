import { GoogleGenAI } from "@google/genai";
import type { AgentRuntime } from "./contracts";
import { geminiJsonSchemas } from "./contracts";

type JsonSchema = Record<string, unknown>;

function apiKey() {
  return process.env.GEMINI_API_KEY?.trim();
}

export function demoMode() {
  return process.env.DEMO === "1" || !apiKey();
}

export function preferredRuntime(): AgentRuntime {
  if (demoMode()) return "demo";
  return process.env.AGENT_RUNTIME === "managed-agent" ? "managed-agent" : "raw-gemini";
}

function parseJson<T>(text: string | undefined): T {
  if (!text) throw new Error("Gemini returned an empty response");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1] ?? text;
  return JSON.parse(fenced.trim()) as T;
}

async function rawGemini<T>(prompt: string, schema: JsonSchema): Promise<T> {
  const key = apiKey();
  if (!key) throw new Error("GEMINI_API_KEY is not configured");

  const client = new GoogleGenAI({ apiKey: key });
  const response = await client.models.generateContent({
    model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: schema,
      temperature: 0.1,
    },
  });

  return parseJson<T>(response.text);
}

async function managedGemini<T>(agentName: string, prompt: string, schema: JsonSchema): Promise<T> {
  const key = apiKey();
  if (!key) throw new Error("GEMINI_API_KEY is not configured");

  const client = new GoogleGenAI({ apiKey: key }) as unknown as {
    agents?: { create: (input: Record<string, unknown>) => Promise<{ id: string }> };
    interactions?: { create: (input: Record<string, unknown>) => Promise<{ output_text?: string }> };
  };

  if (!client.agents?.create || !client.interactions?.create) {
    throw new Error("Managed Agents APIs are unavailable in this SDK version");
  }

  const baseAgent = process.env.ANTIGRAVITY_BASE_AGENT ?? "antigravity-preview-05-2026";
  const agent = await client.agents.create({
    id: `priorauth-${agentName}-${Date.now()}`,
    base_agent: baseAgent,
    system_instruction: "You are a bounded PriorAuth Advocate worker. " +
      "Administrative advocacy only; never give medical advice.",
    base_environment: {
      type: "remote",
      sources: [{ type: "inline", target: ".agents/AGENTS.md", content: prompt }],
    },
  });

  const interaction = await client.interactions.create({
    agent: agent.id,
    environment: "remote",
    input: prompt,
    response_format: { type: "text", mime_type: "application/json", schema },
  });

  return parseJson<T>(interaction.output_text);
}

export async function runStructuredAgent<T>(args: {
  agentName: string;
  prompt: string;
  schema: JsonSchema;
  fallback: T;
}): Promise<{ value: T; runtime: AgentRuntime; warning?: string }> {
  if (demoMode()) return { value: args.fallback, runtime: "demo" };

  try {
    if (preferredRuntime() === "managed-agent") {
      return { value: await managedGemini<T>(args.agentName, args.prompt, args.schema), runtime: "managed-agent" };
    }
    return { value: await rawGemini<T>(args.prompt, args.schema), runtime: "raw-gemini" };
  } catch (error) {
    const warning = error instanceof Error ? error.message : "Gemini agent failed";
    return { value: args.fallback, runtime: "demo", warning };
  }
}

export const schema = geminiJsonSchemas;
