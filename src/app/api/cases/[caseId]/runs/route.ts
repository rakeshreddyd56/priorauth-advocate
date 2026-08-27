import { NextRequest, NextResponse } from 'next/server';
import { createRunDurable, getCaseDurable } from '@/lib/run-store';
import { AppealLetterSchema, DocumentQualitySchema, EvidenceItemSchema } from '@/lib/schemas';

export async function POST(request: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  if (!await getCaseDurable(caseId)) return NextResponse.json({ error: 'Case not found' }, { status: 404 });
  try {
    const body = await request.json();
    const run = await createRunDurable({
      case_id: caseId,
      mode: body.mode === 'live' ? 'live' : 'replay',
      evidence: body.evidence.map((item: unknown) => EvidenceItemSchema.parse(item)),
      quality: DocumentQualitySchema.parse(body.quality),
      appeal_letter: AppealLetterSchema.parse(body.appeal_letter),
    });
    return NextResponse.json(run, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Run creation failed' }, { status: 400 });
  }
}
