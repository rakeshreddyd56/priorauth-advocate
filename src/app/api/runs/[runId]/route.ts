import { NextResponse } from 'next/server';
import { getRunDurable } from '@/lib/run-store';

export async function GET(_request: Request, { params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const run = await getRunDurable(runId);
  return run ? NextResponse.json(run) : NextResponse.json({ error: 'Run not found' }, { status: 404 });
}
