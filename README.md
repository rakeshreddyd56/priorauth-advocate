# PriorAuth Advocate

PriorAuth Advocate is an administrative advocacy copilot for insurance prior-authorization denials: a patient or advocate uploads a denial letter, Gemini agents extract the administrative facts, match the insurer policy, draft an appeal packet, ElevenLabs/Twilio places the filing call, and n8n tracks follow-ups after the confirmation number. It does not provide medical advice, diagnosis, treatment recommendations, or dosing guidance.

## Agent Graph

The full system, sequence, deployment, and contract diagrams are in [`docs/architecture.md`](docs/architecture.md).

```mermaid
flowchart LR
  Planner["Planner"]
  Intake["Intake agent<br/>vision extraction"]
  Policy["Policy agent<br/>RAG over insurer policy"]
  Drafting["Drafting agent<br/>appeal letter"]
  Voice["Voice prep<br/>Gemini call script"]
  Call["ElevenLabs + Twilio<br/>filing call"]
  Tracking["n8n tracking<br/>follow-ups + retries"]
  Result["Confirmation number"]
  Plan["Tracking plan"]

  Planner --> Intake
  Planner --> Policy
  Intake --> Drafting
  Policy --> Drafting
  Drafting --> Voice
  Voice --> Call
  Call --> Result
  Result --> Tracking
  Tracking --> Plan
```

## Event Boundary

Code intended for the Google I/O Hackathon project starts during the May 23, 2026 build window. Anything under `pre-event/` is scaffolding, evaluation, or a disposable smoke test used to de-risk the stack before kickoff.

## Run The Demo

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`, choose **Use sample**, and run the workspace. With `DEMO=1` the five lanes complete without credentials, the owned Twilio IVR is represented by a deterministic rehearsal, and the tracking panel arms Day 5, Day 14, and deadline follow-ups.

To exercise live services, set `DEMO=0` and provide `GEMINI_API_KEY`. Use `AGENT_RUNTIME=raw-gemini` for the stable `@google/genai` path or `AGENT_RUNTIME=managed-agent` after the Antigravity smoke test is green. Add ElevenLabs, Twilio, and n8n variables to enable their adapters. Firestore and Cloud Logging are opt-in with `FIRESTORE_ENABLED=1` and `GOOGLE_LOGGING_ENABLED=1`.

For n8n Cloud, import [`n8n/priorauth-tracking.workflow.json`](n8n/priorauth-tracking.workflow.json). For a Google-native deployment, replace the placeholders in [`infra/cloudrun.yaml`](infra/cloudrun.yaml) and build with the included [`Dockerfile`](Dockerfile).

## Routes

| Route | Purpose |
|---|---|
| `POST /api/run/demo` | Planner fan-out/fan-in for the five visible lanes |
| `POST /api/run/intake` | Gemini or demo Intake contract |
| `POST /api/run/policy` | Gemini or demo Policy contract |
| `POST /api/run/draft` | Gemini or demo AppealLetter contract |
| `POST /api/run/voice-script` | Gemini or demo VoiceScript contract |
| `POST /api/call/start` | ElevenLabs/Twilio call start with rehearsal fallback |
| `POST /api/webhooks/elevenlabs` | Post-call webhook adapter and n8n handoff |
| `POST /api/tracking/demo` | n8n TrackingPlan boundary with local fallback |
| `POST /api/ivr/answer` | Owned simulated insurer IVR entrypoint |

All contracts live in `src/lib/contracts.ts`. The hard boundary is repeated in prompts, generated copy, and the UI: **Administrative advocacy. Not medical advice.**
