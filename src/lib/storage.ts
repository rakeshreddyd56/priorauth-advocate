import type { DemoRunResult } from "./contracts";
import { logEvent } from "./google-cloud";

const memoryRuns = new Map<string, DemoRunResult>();

export async function saveRun(run: DemoRunResult) {
  memoryRuns.set(run.run_id, run);

  if (process.env.FIRESTORE_ENABLED !== "1" || !process.env.GOOGLE_PROJECT_ID) return;
  try {
    const { Firestore } = await import("@google-cloud/firestore");
    const firestore = new Firestore({ projectId: process.env.GOOGLE_PROJECT_ID });
    await firestore.collection(process.env.FIRESTORE_COLLECTION ?? "priorauth-runs").doc(run.run_id).set({
      ...run,
      updated_at: new Date().toISOString(),
    });
    await logEvent("run persisted to Firestore", { run_id: run.run_id });
  } catch (error) {
    await logEvent("Firestore persistence unavailable; memory fallback retained", {
      run_id: run.run_id,
      error: error instanceof Error ? error.message : "unknown",
    });
  }
}

export async function getRun(runId: string) {
  const cached = memoryRuns.get(runId);
  if (cached) return cached;

  if (process.env.FIRESTORE_ENABLED !== "1" || !process.env.GOOGLE_PROJECT_ID) return undefined;
  try {
    const { Firestore } = await import("@google-cloud/firestore");
    const firestore = new Firestore({ projectId: process.env.GOOGLE_PROJECT_ID });
    const snapshot = await firestore.collection(process.env.FIRESTORE_COLLECTION ?? "priorauth-runs").doc(runId).get();
    if (!snapshot.exists) return undefined;
    const run = snapshot.data() as DemoRunResult;
    memoryRuns.set(runId, run);
    return run;
  } catch {
    return undefined;
  }
}
