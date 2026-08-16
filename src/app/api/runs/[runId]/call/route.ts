import { NextRequest, NextResponse } from 'next/server';
import { getRunDurable } from '@/lib/run-store';

export async function POST(request: NextRequest, { params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const run = await getRunDurable(runId);
  if (!run) return NextResponse.json({ error: 'Run not found' }, { status: 404 });
  if (run.status !== 'approved') return NextResponse.json({ error: 'Human approval is required before filing' }, { status: 409 });
  const body = await request.json().catch(() => ({}));
  const origin = request.nextUrl.origin;
  const response = await fetch(`${origin}/api/call/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voiceScript: body.voiceScript,
      denialLetter: body.denialLetter,
      run_id: run.run_id,
    }),
  });
  return NextResponse.json(await response.json(), { status: response.status });
}
