# PriorAuth Advocate

**A replayable evidence ledger for administrative prior-authorization appeals.**

PriorAuth Advocate turns a synthetic denial notice into a source-backed appeal packet, pauses for human approval, records a simulated or live filing, and arms administrative follow-ups.

> Gemini thinks. ElevenLabs speaks. n8n remembers. Every claim has a source.

**Administrative advocacy. Not medical advice.**

## The product loop

```text
Synthetic denial PDF
        ↓
Gemini Intake → Gemini Policy Retrieval → Evidence Verifier
        ↓
Gemini Drafting → Human Approval Gate
        ↓
ElevenLabs/Twilio filing or deterministic replay
        ↓
Confirmation number → n8n/Firestore follow-up timeline
```

The core artifact is a `CaseRun`: the source document, extracted facts, policy clauses, appeal claims, approval event, call transcript, confirmation number, and follow-up schedule in one replayable record.

## Why it is a real project

- Page-marked evidence items link each appeal claim to a denial or reviewed policy source.
- A deterministic verifier blocks uncited claims and flags forbidden predictive or medical-advice language.
- Voice filing is locked until a human approves the packet.
- Replay mode works without API keys and always produces the same confirmation, transcript, and timeline.
- Firestore persistence is available for multi-instance deployments; memory is the local fallback.
- The live path is explicit and optional. The demo never calls a real insurer.

## Stack

| Layer | Product | Role |
|---|---|---|
| Reasoning | Gemini 3.5 Flash | Structured intake, policy extraction, drafting, voice preparation |
| Prompt lab | Google AI Studio | Prompt iteration and fixture evaluation |
| Managed-agent path | Gemini Interactions API + Antigravity planner | Opt-in managed planning with typed lane boundaries and raw Gemini fallback |
| Frontend/backend | Next.js | Case workspace and API routes |
| Policy grounding | Reviewed local Aetna corpus | Deterministic retrieval before Gemini drafting |
| Durable state | Firestore | Cases, runs, events, approvals, and artifacts |
| Voice | ElevenLabs + Twilio | Optional live executor; owned fake IVR for testing |
| Follow-up | n8n Cloud | Day 5, Day 14, and appeal-deadline workflows |

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`, choose **Use Aetna / Humira sample**, run the pipeline, inspect the evidence ledger, approve the packet, and run the recorded simulation.

### Offline replay and recording

```bash
npm run demo:replay
npm run demo:record
```

`demo:replay` writes a portable artifact under `artifacts/replay/` containing the evidence ledger, approval event, transcript, confirmation `A4-7821`, and follow-up plan. `demo:record` writes the stable browser capture manifest under `artifacts/recording/`.

### Verification

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

## API surface

```text
POST /api/cases
POST /api/cases/:caseId/documents
POST /api/cases/:caseId/runs
POST /api/agents/plan
GET  /api/agents/status
GET  /api/runs/:runId
POST /api/runs/:runId/approve
POST /api/runs/:runId/call
GET  /api/runs/:runId/timeline
POST /api/run/verify
POST /api/replay
POST /api/webhooks/elevenlabs
POST /api/webhooks/n8n
POST /api/tracking/webhook
```

Every run uses the same typed contracts in `src/lib/schemas.ts`. The important boundary is `EvidenceItem`: a source type, document ID, page, quote, normalized administrative fact, and review flag.

## Demo modes

| Mode | External APIs | Purpose |
|---|---|---|
| `replay` | None | Stable recording and stage backup |
| `live` | Gemini/Vertex, optional Antigravity planner, ElevenLabs, Twilio, n8n and Firestore | Integration smoke test |

Set `FIRESTORE_ENABLED=1` only after configuring Application Default Credentials and a Google Cloud project. Set `MANAGED_AGENTS_ENABLED=1` with `GEMINI_API_KEY` to activate the Antigravity planner through the Gemini Interactions API; the typed lane routes remain the explicit fallback if that preview API is unavailable. Set the ElevenLabs and n8n variables for the live path. Live webhooks require HMAC secrets; replay/dev accepts unsigned local callbacks. Never commit `.env` or real patient documents.

## Safety boundary

This project reads insurer paperwork, quotes reviewed policy language, drafts administrative correspondence, files a simulated or authorized appeal, and tracks deadlines. It does not diagnose, prescribe, recommend treatment, determine eligibility, predict approval, or replace a clinician.

All committed fixtures are synthetic. The demo IVR is owned by this project and is not a real insurer.

## Project map

```text
src/app/page.tsx                 Case workspace and replay/live controls
src/lib/schemas.ts               Typed contracts and CaseRun state
src/lib/evidence.ts              Evidence ledger and deterministic verifier
src/lib/run-store.ts             Case/run state with Firestore adapter
src/lib/call-store.ts            Durable call results/context with replay memory fallback
src/lib/managed-agent.ts         Antigravity planner adapter and runtime status
src/lib/policy-corpus.ts         Reviewed policy retrieval
src/app/api/run/*                Agent lane endpoints
src/app/api/runs/*               Approval, call, and timeline endpoints
src/app/api/replay               Full offline scenario
corpus/policies/                 Reviewed synthetic-demo policy corpus
scripts/run-replay.ts            Portable replay artifact generator
public/deck.html                 Presentation artifact
```

## License

MIT.
