import { NextResponse } from "next/server";
import { runDemoPlanner } from "@/lib/planner";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { raw_text?: string };
  try {
    return NextResponse.json(await runDemoPlanner(body.raw_text));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Planner failed" }, { status: 500 });
  }
}
