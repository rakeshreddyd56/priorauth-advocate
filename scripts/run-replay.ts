import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { MOCK_APPEAL_LETTER, MOCK_CALL_RESULT, MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH, MOCK_TRACKING_PLAN, MOCK_VOICE_SCRIPT } from '@/lib/fallback-data';
import { buildEvidenceLedger, verifyAppeal } from '@/lib/evidence';
import { approveRun, attachCall, createCase, createRun } from '@/lib/run-store';

async function main() {
  const evidence = buildEvidenceLedger(MOCK_DENIAL_LETTER, MOCK_POLICY_MATCH);
  const quality = verifyAppeal(MOCK_APPEAL_LETTER, evidence);
  const caseRecord = createCase(MOCK_DENIAL_LETTER.raw_text, 'synthetic-aetna-humira-denial.txt');
  const run = createRun({ case_id: caseRecord.case_id, mode: 'replay', evidence, quality, appeal_letter: MOCK_APPEAL_LETTER });
  const approved = approveRun(run.run_id, 'replay-reviewer');
  const filed = approved ? attachCall(run.run_id, { ...MOCK_CALL_RESULT, conversation_id: `replay-${run.run_id}` }, { ...MOCK_TRACKING_PLAN, run_id: run.run_id }) : null;
  const finalRun = filed || approved || run;
  const outputDir = path.join(process.cwd(), 'artifacts', 'replay');

  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(outputDir, `${finalRun.run_id}.json`), JSON.stringify({ run: finalRun, voice_script: MOCK_VOICE_SCRIPT }, null, 2));

  console.log(JSON.stringify({
    mode: finalRun.mode,
    run_id: finalRun.run_id,
    status: finalRun.status,
    evidence_items: finalRun.evidence.length,
    every_claim_cited: finalRun.quality.every_claim_cited,
    confirmation_number: finalRun.call_result?.confirmation_number,
    followups: finalRun.tracking_plan?.followups.length,
    artifact: path.join('artifacts', 'replay', `${finalRun.run_id}.json`),
  }, null, 2));
}

void main();
