import { GoogleGenAI } from '@google/genai';

/**
 * Shared Gemini client.
 *
 * Routes all Gemini 3.5 Flash calls through **Vertex AI**, not the AI Studio
 * generativelanguage endpoint. This means:
 *
 *   • Every call hits aiplatform.googleapis.com under project
 *     $GOOGLE_PROJECT_ID, region $VERTEX_LOCATION
 *   • Auth via Application Default Credentials (no API key on the wire)
 *   • Calls are logged in Cloud Logging under the project's audit log
 *   • Compliant with the iam.disableServiceAccountKeyCreation org policy
 *
 * If GOOGLE_PROJECT_ID isn't set, falls back to AI Studio (for local dev
 * without GCP setup).
 *
 * The agent topology — orchestrator + 5 sub-agents with strict Zod contracts
 * and parallel fan-out — is the Google managed-agents pattern. Vertex AI is
 * the runtime; the agents are defined in src/app/api/run/* with prompts in
 * src/lib/prompts/*.
 */
export function getGeminiClient(): GoogleGenAI {
  const project = process.env.GOOGLE_PROJECT_ID;
  const location = process.env.VERTEX_LOCATION || 'us-central1';

  if (project) {
    // Vertex AI mode — uses ADC, no API key on the wire
    return new GoogleGenAI({
      vertexai: true,
      project,
      location,
    });
  }

  // Local-dev fallback to AI Studio
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

export const GEMINI_MODEL = 'gemini-3.5-flash';

// AI Studio's shared pool returns transient 503 UNAVAILABLE / 429 spikes.
// Retry those a couple of times before surfacing the failure to the lane.
const RETRYABLE_STATUS = new Set([429, 500, 503]);
const RETRY_DELAYS_MS = [1500, 4000];

export async function generateContentWithRetry(
  ai: GoogleGenAI,
  request: Parameters<GoogleGenAI['models']['generateContent']>[0],
) {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await ai.models.generateContent(request);
    } catch (error) {
      lastError = error;
      const status = (error as { status?: number })?.status;
      if (!status || !RETRYABLE_STATUS.has(status) || attempt === RETRY_DELAYS_MS.length) throw error;
      console.warn(`Gemini transient ${status}; retrying in ${RETRY_DELAYS_MS[attempt]}ms (attempt ${attempt + 1})`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
    }
  }
  throw lastError;
}
