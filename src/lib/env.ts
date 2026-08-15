const REQUIRED_VARS = [
  "GEMINI_API_KEY",
  "GOOGLE_PROJECT_ID",
  "FIRESTORE_ENABLED",
  "ELEVENLABS_API_KEY",
  "ELEVENLABS_AGENT_ID",
  "N8N_WEBHOOK_URL",
  "DEMO_MODE"
];

let logged = false;

export function logEnvStatus() {
  if (logged) return;
  const status = REQUIRED_VARS.map(v => `${v}=${process.env[v] ? 'SET' : 'MISSING'}`).join(', ');
  console.log(`[ENV BOOT STATUS] ${status}`);
  logged = true;
}

// Perform boot check once in server environments
if (typeof window === 'undefined') {
  logEnvStatus();
}

export function verifyEnv(vars: string[]): { ok: boolean; missing: string[] } {
  const missing = vars.filter(v => !process.env[v]);
  return {
    ok: missing.length === 0,
    missing
  };
}
