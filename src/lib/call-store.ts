import { CallResultSchema, type CallResult } from '@/lib/schemas';

type StoredResult = {
  result: CallResult;
  receivedAt: number;
};

type CallContext = {
  run_id?: string;
  denialLetter?: Record<string, unknown>;
  voiceScript?: Record<string, unknown>;
};

type FirestoreClient = import('@google-cloud/firestore').Firestore;

declare global {
  // eslint-disable-next-line no-var
  var __callStore: Map<string, StoredResult> | undefined;
  // eslint-disable-next-line no-var
  var __contextStore: Map<string, { ctx: CallContext; receivedAt: number }> | undefined;
  // eslint-disable-next-line no-var
  var __priorAuthFirestore: FirestoreClient | undefined;
}

const store = globalThis.__callStore ?? (globalThis.__callStore = new Map());
const contextStore = globalThis.__contextStore ?? (globalThis.__contextStore = new Map());

function firestoreConfigured() {
  return process.env.FIRESTORE_ENABLED === '1' && Boolean(process.env.GOOGLE_PROJECT_ID);
}

async function getFirestore(): Promise<FirestoreClient | undefined> {
  if (!firestoreConfigured()) return undefined;
  if (globalThis.__priorAuthFirestore) return globalThis.__priorAuthFirestore;

  try {
    const { Firestore } = await import('@google-cloud/firestore');
    globalThis.__priorAuthFirestore = new Firestore({
      projectId: process.env.GOOGLE_PROJECT_ID,
      ignoreUndefinedProperties: true,
    });
    return globalThis.__priorAuthFirestore;
  } catch (error) {
    console.error('Firestore call-store initialization unavailable:', error instanceof Error ? error.message : error);
    return undefined;
  }
}

function documentId(key: string) {
  return encodeURIComponent(key).replace(/%/g, '_');
}

function uniqueKeys(key: string, result: CallResult) {
  return [...new Set([key, result.call_sid, result.conversation_id].filter(Boolean))];
}

function indexCallResult(keys: string[], result: CallResult) {
  const receivedAt = Date.now();
  for (const lookupKey of keys) store.set(lookupKey, { result, receivedAt });
}

async function persistCallResult(keys: string[], result: CallResult) {
  const firestore = await getFirestore();
  if (!firestore) return;

  const payload = {
    ...result,
    lookup_keys: keys,
    updated_at_iso: new Date().toISOString(),
  };
  await Promise.all(keys.map((key) => firestore
    .collection(process.env.FIRESTORE_CALL_COLLECTION || 'priorauth-call-results')
    .doc(documentId(key))
    .set(payload, { merge: true })));
}

export async function rememberCallResult(key: string, result: CallResult) {
  const validated = CallResultSchema.parse(result);
  const keys = uniqueKeys(key, validated);
  indexCallResult(keys, validated);

  try {
    await persistCallResult(keys, validated);
  } catch (error) {
    console.error('Durable call-result persistence unavailable; memory state retained:', error instanceof Error ? error.message : error);
  }
}

export function recallCallResult(key: string): CallResult | null {
  return store.get(key)?.result ?? null;
}

export async function recallCallResultDurable(key: string): Promise<CallResult | null> {
  const local = recallCallResult(key);
  if (local) return local;

  const firestore = await getFirestore();
  if (!firestore) return null;

  try {
    const snapshot = await firestore
      .collection(process.env.FIRESTORE_CALL_COLLECTION || 'priorauth-call-results')
      .doc(documentId(key))
      .get();
    if (!snapshot.exists) return null;
    const result = CallResultSchema.parse(snapshot.data());
    indexCallResult(uniqueKeys(key, result), result);
    return result;
  } catch (error) {
    console.error('Durable call-result lookup unavailable:', error instanceof Error ? error.message : error);
    return null;
  }
}

function redactContext(ctx: CallContext): CallContext {
  const denialLetter = ctx.denialLetter ? { ...ctx.denialLetter } : undefined;
  if (denialLetter) {
    const memberId = typeof denialLetter.member_id === 'string' ? denialLetter.member_id : '';
    denialLetter.member_id = memberId.slice(-4);
    denialLetter.raw_text = '[redacted from call context]';
  }

  return {
    run_id: ctx.run_id,
    denialLetter,
    voiceScript: ctx.voiceScript,
  };
}

async function persistCallContext(key: string, ctx: CallContext) {
  const firestore = await getFirestore();
  if (!firestore) return;

  await firestore
    .collection(process.env.FIRESTORE_CONTEXT_COLLECTION || 'priorauth-call-context')
    .doc(documentId(key))
    .set({
      context: redactContext(ctx),
      updated_at_iso: new Date().toISOString(),
    }, { merge: true });
}

export async function rememberCallContext(key: string, ctx: CallContext) {
  const receivedAt = Date.now();
  contextStore.set(key, { ctx, receivedAt });

  try {
    await persistCallContext(key, ctx);
  } catch (error) {
    console.error('Durable call-context persistence unavailable; memory state retained:', error instanceof Error ? error.message : error);
  }
}

export function recallCallContext(key: string): CallContext | null {
  return contextStore.get(key)?.ctx ?? null;
}

export async function recallCallContextDurable(key: string): Promise<CallContext | null> {
  const local = recallCallContext(key);
  if (local) return local;

  const firestore = await getFirestore();
  if (!firestore) return null;

  try {
    const snapshot = await firestore
      .collection(process.env.FIRESTORE_CONTEXT_COLLECTION || 'priorauth-call-context')
      .doc(documentId(key))
      .get();
    if (!snapshot.exists) return null;
    const data = snapshot.data() as { context?: CallContext };
    if (!data.context) return null;
    contextStore.set(key, { ctx: data.context, receivedAt: Date.now() });
    return data.context;
  } catch (error) {
    console.error('Durable call-context lookup unavailable:', error instanceof Error ? error.message : error);
    return null;
  }
}

export function callStoreSize(): number {
  return store.size;
}
