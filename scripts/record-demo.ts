import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

async function main() {
  const baseUrl = process.env.DEMO_BASE_URL || 'http://localhost:3000';
  const outputDir = path.join(process.cwd(), 'artifacts', 'recording');
  await mkdir(outputDir, { recursive: true });

  const manifest = {
    title: 'PriorAuth Advocate — Evidence Ledger Replay',
    base_url: baseUrl,
    steps: [
      'Open the dashboard and click Use Aetna / Humira sample.',
      'Run the multi-agent pipeline.',
      'Open the evidence ledger and read the source page markers.',
      'Approve the administrative packet.',
      'Run the recorded simulation.',
      'Show confirmation A4-7821 and the n8n follow-up timeline.',
    ],
    capture_command: `Use a browser recorder on ${baseUrl}; the replay path has no external API dependency.`,
  };

  await writeFile(path.join(outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  try {
    await access(path.join(process.cwd(), 'artifacts', 'replay'));
    console.log('Recording manifest ready. Replay artifacts exist; capture the stable UI sequence with your browser recorder.');
  } catch {
    console.log('Recording manifest ready. Run npm run demo:replay first, then capture the UI sequence with your browser recorder.');
  }
  console.log(path.join('artifacts', 'recording', 'manifest.json'));
}

void main();
