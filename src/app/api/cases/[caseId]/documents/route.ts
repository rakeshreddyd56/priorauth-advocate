import { NextRequest, NextResponse } from 'next/server';
import { addCaseDocumentDurable, getCaseDurable } from '@/lib/run-store';

export async function POST(request: NextRequest, { params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  if (!await getCaseDurable(caseId)) return NextResponse.json({ error: 'Case not found' }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const filename = typeof body.filename === 'string' && body.filename.trim() ? body.filename.trim() : 'uploaded-document';
  const mimeType = typeof body.mime_type === 'string' && body.mime_type.trim() ? body.mime_type : 'application/octet-stream';
  const rawText = typeof body.raw_text === 'string' ? body.raw_text : '';
  const sizeBytes = typeof body.size_bytes === 'number' && body.size_bytes >= 0
    ? body.size_bytes
    : rawText.length;
  const document = await addCaseDocumentDurable(caseId, { filename, mime_type: mimeType, size_bytes: sizeBytes });
  return document
    ? NextResponse.json(document, { status: 201 })
    : NextResponse.json({ error: 'Case not found' }, { status: 404 });
}
