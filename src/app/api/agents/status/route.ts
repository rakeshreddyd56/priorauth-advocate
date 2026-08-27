import { NextResponse } from 'next/server';
import { getManagedAgentStatus } from '@/lib/managed-agent';

export async function GET() {
  const managedAgent = getManagedAgentStatus();
  return NextResponse.json({
    managed_agent: managedAgent,
    raw_gemini: {
      configured: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_PROJECT_ID),
      model: 'gemini-3.5-flash',
    },
    elevenlabs: {
      configured: Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_AGENT_ID),
    },
    firestore: {
      enabled: process.env.FIRESTORE_ENABLED === '1' && Boolean(process.env.GOOGLE_PROJECT_ID),
      collection: process.env.FIRESTORE_COLLECTION || 'priorauth-runs',
    },
    replay: {
      enabled: process.env.DEMO_MODE === 'replay' || process.env.DEMO === '1',
    },
  });
}
