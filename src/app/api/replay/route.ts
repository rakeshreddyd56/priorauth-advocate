import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { MOCK_APPEAL_LETTER, MOCK_CALL_RESULT, MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH, MOCK_TRACKING_PLAN, MOCK_VOICE_SCRIPT } from '@/lib/fallback-data';
import { buildEvidenceLedger, verifyAppeal } from '@/lib/evidence';
import { approveRun, attachCall, createCase, createRun } from '@/lib/run-store';

export async function POST() {
  const evidence = buildEvidenceLedger(MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH);
  const quality = verifyAppeal(MOCK_APPEAL_LETTER, evidence);
  const caseRecord = createCase(MOCK_DENIAL_LETTER.raw_text, 'synthetic-aetna-humira-denial.txt');
  const created = createRun({ case_id: caseRecord.case_id, mode: 'replay', evidence, quality, appeal_letter: MOCK_APPEAL_LETTER });
  const approved = approveRun(created.run_id, 'replay-reviewer');
  const tracking = { ...MOCK_TRACKING_PLAN, run_id: created.run_id };
  const filed = approved ? attachCall(created.run_id, { ...MOCK_CALL_RESULT, conversation_id: `replay-${created.run_id}` }, tracking) : null;
  const run = filed || approved || created;

  try {
    const artifactDir = path.join(process.cwd(), 'artifacts', 'replay');
    await fs.mkdir(artifactDir, { recursive: true });
    await fs.writeFile(path.join(artifactDir, `${run.run_id}.json`), JSON.stringify({ run, voice_script: MOCK_VOICE_SCRIPT }, null, 2));
  } catch {
    // Serverless deployments may not expose a writable filesystem; the API response remains the artifact.
  }

  return NextResponse.json({ run, voice_script: MOCK_VOICE_SCRIPT, mode: 'replay', confirmation_number: 'A4-7821' });
}
