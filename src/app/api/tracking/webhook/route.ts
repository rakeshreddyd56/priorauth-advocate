import { NextRequest, NextResponse } from 'next/server';
import { TrackingPlanSchema } from '@/lib/schemas';
import { attachTrackingPlanDurable } from '@/lib/run-store';
import { requiresWebhookSignature, verifyWebhookSignature } from '@/lib/webhook-security';

/**
 * n8n → backend: TrackingPlan callback.
 *
 * After n8n builds the TrackingPlan from a CallResult, it POSTs back here so
 * the frontend can render the Day 5 / 14 / 30 timeline + escalation flags.
 *
 * Persists the plan into the CaseRun keyed by run_id. In-memory state is used
 * locally; the Firestore adapter is used when FIRESTORE_ENABLED=1.
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const secret = process.env.N8N_WEBHOOK_SECRET;
    const signature = request.headers.get('X-PriorAuth-Signature');
    if ((secret && !verifyWebhookSignature(rawBody, signature, secret)) || (requiresWebhookSignature() && !secret)) {
      return NextResponse.json({ error: 'Invalid tracking webhook signature' }, { status: 401 });
    }

    const body = JSON.parse(rawBody);
    const parsed = TrackingPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid TrackingPlan payload', issues: parsed.error.issues }, { status: 400 });
    }

    if (!parsed.data.run_id) {
      return NextResponse.json({ error: 'TrackingPlan body required' }, { status: 400 });
    }

    const persisted = await attachTrackingPlanDurable(parsed.data.run_id, parsed.data);

    console.log('[tracking/webhook] received from n8n:', JSON.stringify({
      run_id: parsed.data.run_id,
      filed_at: parsed.data.filed_at_iso,
      followups: parsed.data.followups.length,
      persisted: !!persisted,
    }));

    return NextResponse.json({
      acknowledged: true,
      run_id: parsed.data.run_id,
      persisted: !!persisted,
      received_at_iso: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('[tracking/webhook] error:', error);
    return NextResponse.json({ error: error instanceof SyntaxError ? 'Invalid JSON body' : error.message }, { status: error instanceof SyntaxError ? 400 : 500 });
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, endpoint: '/api/webhooks/n8n', method: 'POST' });
}
