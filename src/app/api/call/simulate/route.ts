import { NextRequest, NextResponse } from 'next/server';
import { rememberCallResult } from '@/lib/call-store';
import { CallResultSchema } from '@/lib/schemas';
import { MOCK_CALL_RESULT, MOCK_TRACKING_PLAN } from '@/lib/fallback-data';
import { attachCallDurable, getRunDurable } from '@/lib/run-store';

// Demo-stage fallback: when Twilio trial / carrier filter / venue wifi makes
// the live outbound call unreliable, this endpoint injects a canonical
// successful CallResult into the call-store. The frontend's normal poll picks
// it up exactly as if the real ElevenLabs webhook had fired.
//
// This preserves the rest of the demo flow (transcript streaming, confirmation
// number capture, Tracking lane firing) without dialing a phone.
//
// Usage: POST /api/call/simulate { conversation_id: string }

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const conversationId = body.conversation_id || 'conv-demo-simulated';
    if (body.run_id) {
      const run = await getRunDurable(body.run_id);
      if (!run) return NextResponse.json({ error: 'Run not found' }, { status: 404 });
      if (run.status === 'filed' && run.call_result) {
        return NextResponse.json({
          success: true,
          callResult: run.call_result,
          mode: 'simulated-replay',
          note: 'Idempotent replay — the existing filed result was returned.',
          run,
        });
      }
      if (run.status !== 'approved') return NextResponse.json({ error: 'Human approval is required before simulation' }, { status: 409 });
    }

    const result = {
      ...MOCK_CALL_RESULT,
      conversation_id: conversationId,
      call_sid: `CA-replay-${body.run_id || 'demo'}`,
    };

    const validated = CallResultSchema.parse(result);
    await rememberCallResult(conversationId, validated);
    const run = body.run_id
      ? await attachCallDurable(body.run_id, validated, { ...MOCK_TRACKING_PLAN, run_id: body.run_id })
      : null;

    return NextResponse.json({
      success: true,
      callResult: validated,
      mode: 'simulated',
      note: 'Stage fallback — same UI flow, no live phone call.',
      run,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
