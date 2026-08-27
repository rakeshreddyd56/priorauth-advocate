import { NextRequest, NextResponse } from 'next/server';
import { createCaseDurable } from '@/lib/run-store';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const rawText = typeof body.raw_text === 'string' ? body.raw_text : '';
  if (!rawText.trim()) return NextResponse.json({ error: 'raw_text is required' }, { status: 400 });
  return NextResponse.json(await createCaseDurable(rawText, typeof body.filename === 'string' ? body.filename : 'denial-notice.txt'), { status: 201 });
}
