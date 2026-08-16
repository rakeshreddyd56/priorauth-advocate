import { NextRequest, NextResponse } from 'next/server';
import { TrackingPlanSchema } from '@/lib/schemas';
import { MOCK_TRACKING_PLAN } from '@/lib/fallback-data';
import { signWebhookPayload } from '@/lib/webhook-security';

function deterministicPlan(callResult: any) {
  const filedAt = callResult?.filed_at_iso || new Date().toISOString();
  const filedDate = new Date(filedAt);
  const deadline = callResult?.appeal_deadline_iso || new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
  const day5 = new Date(filedDate.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString();
  const day14 = new Date(filedDate.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();

  return TrackingPlanSchema.parse({
    run_id: callResult?.run_id || callResult?.conversation_id || MOCK_TRACKING_PLAN.run_id,
    filed_at_iso: filedAt,
    appeal_deadline_iso: deadline,
    next_action_iso: day5,
    followups: [
      { at_iso: day5, task: 'status_call', owner: 'n8n', status: 'scheduled' },
      { at_iso: day14, task: 'fax_refile', owner: 'user', status: 'waiting' },
      { at_iso: deadline, task: 'state_complaint', owner: 'user', status: 'waiting' },
    ],
    escalation_ready: { state_complaint: false, external_review_packet: false },
  });
}

export async function POST(request: NextRequest) {
  try {
    const callResult = await request.json().catch(() => null);
    const fallback = deterministicPlan(callResult);
    const n8nUrl = process.env.N8N_WEBHOOK_URL;

    if (n8nUrl && callResult) {
      try {
        const rawBody = JSON.stringify(callResult);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (process.env.N8N_WEBHOOK_SECRET) {
          headers['X-PriorAuth-Signature'] = signWebhookPayload(rawBody, process.env.N8N_WEBHOOK_SECRET);
        }
        const n8nResponse = await fetch(n8nUrl, { method: 'POST', headers, body: rawBody });
        if (n8nResponse.ok) {
          const parsed = TrackingPlanSchema.safeParse(await n8nResponse.json().catch(() => null));
          if (parsed.success) return NextResponse.json(parsed.data, { headers: { 'X-Lane-Source': 'n8n' } });
        }
        console.error(`n8n tracking handoff failed (${n8nResponse.status})`);
      } catch (error) {
        console.error('n8n tracking handoff unavailable:', error instanceof Error ? error.message : error);
      }
    }

    return NextResponse.json(fallback, { headers: { 'X-Lane-Source': 'deterministic fallback' } });
  } catch (error: any) {
    console.error('Error in tracking route:', error);
    return NextResponse.json(MOCK_TRACKING_PLAN, { headers: { 'X-Lane-Source': 'demo cache' } });
  }
}
