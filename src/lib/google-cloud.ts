import crypto from "node:crypto";

export async function logEvent(message: string, metadata: Record<string, unknown> = {}) {
  console.info(`[priorauth] ${message}`, metadata);
  if (process.env.GOOGLE_LOGGING_ENABLED !== "1" || !process.env.GOOGLE_PROJECT_ID) return;

  try {
    const { Logging } = await import("@google-cloud/logging");
    const logging = new Logging({ projectId: process.env.GOOGLE_PROJECT_ID });
    const log = logging.log("priorauth-advocate");
    const entry = log.entry({ resource: { type: "cloud_run_revision" } }, { message, ...metadata });
    await log.write(entry);
  } catch (error) {
    console.warn("Google Cloud Logging unavailable", error);
  }
}

export async function readSecret(secretName: string) {
  if (!process.env.GOOGLE_PROJECT_ID) return undefined;
  try {
    const { SecretManagerServiceClient } = await import("@google-cloud/secret-manager");
    const client = new SecretManagerServiceClient();
    const [version] = await client.accessSecretVersion({
      name: `projects/${process.env.GOOGLE_PROJECT_ID}/secrets/${secretName}/versions/latest`,
    });
    return version.payload?.data?.toString();
  } catch (error) {
    console.warn(`Secret Manager lookup failed for ${secretName}`, error);
    return undefined;
  }
}

export function safeToken(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 12);
}
