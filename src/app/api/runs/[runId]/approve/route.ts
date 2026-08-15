import { NextRequest, NextResponse } from 'next/server';
import { approveRunDurable } from '@/lib/run-store';

export async function POST(request: NextRequest, { params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const body = await request.json().catch(() => ({}));
  const run = await approveRunDurable(runId, typeof body.approved_by === 'string' ? body.approved_by : 'demo-reviewer');
  return run ? NextResponse.json(run) : NextResponse.json({ error: 'Run not found' }, { status: 404 });
}
