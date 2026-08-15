import { NextResponse } from 'next/server';
import { getRun } from '@/lib/run-store';

export async function GET(_request: Request, { params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const run = getRun(runId);
  return run ? NextResponse.json({ run_id: run.run_id, status: run.status, events: run.events, tracking_plan: run.tracking_plan }) : NextResponse.json({ error: 'Run not found' }, { status: 404 });
}
