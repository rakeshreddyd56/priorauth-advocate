import { NextRequest, NextResponse } from 'next/server';
import { buildEvidenceLedger, verifyAppeal } from '@/lib/evidence';
import { AppealLetterSchema, DenialLetterSchema, PolicyMatchSchema } from '@/lib/schemas';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const denial = DenialLetterSchema.parse(body.denial);
    const policy = PolicyMatchSchema.parse(body.policy);
    const evidence = buildEvidenceLedger(denial, policy);
    const quality = body.appeal ? verifyAppeal(AppealLetterSchema.parse(body.appeal), evidence) : {
      required_fields_present: evidence.some((item) => item.id === 'denial-reason'),
      policy_clause_located: evidence.some((item) => item.source === 'policy'),
      appeal_deadline_found: evidence.some((item) => item.id === 'denial-deadline'),
      every_claim_cited: false,
      human_review_required: true,
      warnings: ['Appeal draft is not available yet.'],
    };

    return NextResponse.json({ evidence, quality }, { headers: { 'X-Lane-Source': 'deterministic-verifier' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Evidence verification failed' }, { status: 400 });
  }
}
