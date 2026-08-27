import { NextResponse } from 'next/server';
import { planRun } from '@/lib/agent-planner';

export async function POST() {
  return NextResponse.json(await planRun());
}
