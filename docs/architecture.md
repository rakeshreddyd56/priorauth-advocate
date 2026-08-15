# PriorAuth Advocate Architecture

This document describes the architecture implemented in this repository. The product is an administrative advocacy demo: it extracts facts from a synthetic prior-authorization denial, matches policy language, drafts an appeal, prepares a filing call, captures the call result, and schedules follow-up work.

The safety boundary is explicit throughout the system: **Administrative advocacy. Not medical advice.**

## System Architecture

```mermaid
flowchart TB
  User["Patient or advocate\nBrowser"]

  subgraph Next["Next.js application"]
    UI["App Router UI\napp/page.tsx"]
    Demo["POST /api/run/demo\nplanner route"]
    AgentRoutes["Agent routes\n/intake /policy /draft /voice-script"]
    CallRoute["POST /api/call/start"]
    ElevenWebhook["POST /api/webhooks/elevenlabs"]
    TrackingRoute["POST /api/tracking/demo\nGET /api/tracking/plan/:runId"]
    IVR["Owned Twilio IVR routes\n/ivr/answer /menu /member-id /describe /confirmation"]
    Planner["runDemoPlanner\nfan-out / fan-in"]
    Agents["runIntake\nrunPolicy\nrunDrafting\nrunVoicePrep"]
    Contracts["Zod contracts\nDenialLetter · PolicyMatch\nAppealLetter · VoiceScript\nCallResult · TrackingPlan"]
    Storage["Run persistence\nMemory Map + optional Firestore"]
    Logging["Event logging\nConsole + optional Cloud Logging"]
  end

  subgraph Gemini["Gemini reasoning boundary"]
    DemoRuntime["DEMO=1\nsynthetic deterministic fixtures"]
    Raw["Raw Gemini fallback\n@google/genai"]
    Managed["Optional managed-agent path\nAgents + Interactions API"]
    Flash["gemini-3.5-flash"]
  end

  subgraph Voice["Voice execution"]
    Eleven["ElevenLabs Conversational AI\noutbound-call"]
    Twilio["Twilio phone bridge"]
    SimIVR["Synthetic insurer IVR\nowned TwiML endpoints"]
  end

  subgraph Tracking["Durable follow-up boundary"]
    N8N["n8n Cloud\nPriorAuth Tracking webhook"]
    Plan["TrackingPlan\nDay 5 · Day 14 · deadline"]
    Fallback["Static tracking fallback\nkeeps demo moving"]
  end

  User --> UI
  UI --> Demo
  UI --> CallRoute
  Demo --> Planner
  Planner --> Agents
  AgentRoutes --> Agents
  Agents --> Contracts
  Agents --> DemoRuntime
  Agents --> Raw
  Agents --> Managed
  Raw --> Flash
  Managed --> Flash
  Planner --> Storage
  Planner --> Logging

  CallRoute --> Eleven
  Eleven --> Twilio
  Twilio --> SimIVR
  Eleven -. post-call webhook .-> ElevenWebhook
  ElevenWebhook --> Contracts
  ElevenWebhook --> TrackingRoute
  TrackingRoute --> N8N
  N8N --> Plan
  TrackingRoute -. timeout or missing URL .-> Fallback
  Fallback --> Plan
  ElevenWebhook --> Storage
  ElevenWebhook --> Logging

  Contracts -. validates every handoff .-> Planner
  Contracts -. validates every handoff .-> CallRoute
  Contracts -. validates every handoff .-> TrackingRoute
```

## Agent Graph

The planner is the control point. Intake and Policy are independent at the beginning of a run, then the later agents consume validated outputs.

```mermaid
flowchart LR
  Input["Synthetic denial text\nor future uploaded OCR text"]
  Intake["Intake\nextract + redact administrative facts"]
  Policy["Policy\nmatch policy and pull clauses"]
  Draft["Drafting\nwrite policy-grounded appeal"]
  VoicePrep["Voice Prep\ncreate bounded filing script"]
  Call["ElevenLabs + Twilio\nfile through synthetic IVR"]
  Result["CallResult\nconfirmation or callback state"]
  Track["n8n Tracking\ncreate follow-up plan"]
  UI["Five visible lanes\nIntake · Policy · Drafting · Voice · Tracking"]

  Input --> Intake
  Input --> Policy
  Intake --> Draft
  Policy --> Draft
  Draft --> VoicePrep
  VoicePrep --> Call
  Call --> Result
  Result --> Track
  Intake -. lane state .-> UI
  Policy -. lane state .-> UI
  Draft -. lane state .-> UI
  VoicePrep -. lane state .-> UI
  Track -. lane state .-> UI
```

## End-To-End Demo Sequence

```mermaid
sequenceDiagram
  autonumber
  participant U as Browser
  participant P as Planner route
  participant G as Gemini runtime
  participant S as Run storage
  participant E as ElevenLabs
  participant T as Twilio / owned IVR
  participant W as ElevenLabs webhook
  participant N as n8n Cloud

  U->>P: POST /api/run/demo
  P->>G: Intake + Policy in parallel
  G-->>P: DenialLetter + PolicyMatch
  P->>G: Drafting(Intake, Policy)
  G-->>P: AppealLetter
  P->>G: VoicePrep(Intake, AppealLetter)
  G-->>P: VoiceScript
  P->>S: Save run with Tracking queued
  P-->>U: Five lanes + appeal + call script

  U->>P: POST /api/call/start
  P->>E: Start outbound call with dynamic VoiceScript variables
  E->>T: Voice agent navigates synthetic insurer IVR
  T-->>E: Confirmation A4-7821
  E-->>W: Post-call transcript webhook
  W->>N: POST CallResult
  N-->>W: TrackingPlan
  W->>S: Attach CallResult + TrackingPlan
  W-->>U: Updated run state
```

## Runtime And Deployment Boundaries

```mermaid
flowchart TB
  subgraph LocalOrVercel["Vercel or local Next.js runtime"]
    Web["Browser UI"]
    Routes["Next.js API route handlers"]
    PlannerCode["Planner + agent adapters"]
  end

  subgraph Google["Google services, optional or production path"]
    AIStudio["Google AI Studio\nAPI key and prompt prototyping"]
    GeminiAPI["Gemini API\ngemini-3.5-flash"]
    ManagedAgents["Managed Agents / Interactions\nAntigravity path"]
    Firestore["Firestore\nrun persistence"]
    CloudLogging["Cloud Logging\nstructured events"]
    Secrets["Secret Manager\noptional secret source"]
  end

  subgraph External["External execution services"]
    ElevenLabs["ElevenLabs Conversational AI"]
    Twilio["Twilio + synthetic IVR"]
    N8n["n8n Cloud"]
  end

  Web --> Routes --> PlannerCode
  PlannerCode --> GeminiAPI
  PlannerCode -. managed runtime .-> ManagedAgents
  AIStudio -. prompt and contract prototyping .-> GeminiAPI
  PlannerCode -. optional .-> Firestore
  PlannerCode -. optional .-> CloudLogging
  PlannerCode -. optional .-> Secrets
  PlannerCode --> ElevenLabs --> Twilio
  PlannerCode --> N8n
```

`DEMO=1` intentionally replaces external calls with deterministic fixtures so the stage demo remains runnable without credentials. With `DEMO=0`, `GEMINI_API_KEY` enables the raw Gemini path; `AGENT_RUNTIME=managed-agent` selects the managed-agent adapter when the installed SDK exposes that API. ElevenLabs and n8n each have graceful local fallbacks.

## Contract Handoffs

```mermaid
flowchart LR
  Denial["DenialLetter\nredacted administrative facts"]
  Policy["PolicyMatch\nsource clauses + references"]
  Appeal["AppealLetter\nletter + citations"]
  Script["VoiceScript\nlast-four verification + summary"]
  Call["CallResult\ntranscript + confirmation"]
  Tracking["TrackingPlan\nfollow-up schedule"]

  Denial --> Policy
  Denial --> Appeal
  Policy --> Appeal
  Denial --> Script
  Appeal --> Script
  Script --> Call
  Denial --> Tracking
  Call --> Tracking
```

All six contracts are defined and validated in [`src/lib/contracts.ts`](../src/lib/contracts.ts). This is the boundary that keeps generated content, third-party webhooks, and UI state from silently drifting apart.

## Route Map

| Boundary | Route | Responsibility |
| --- | --- | --- |
| Planner | `POST /api/run/demo` | Run Intake and Policy in parallel, then Drafting and Voice Prep |
| Agent contracts | `POST /api/run/intake` | Extract `DenialLetter` |
| Agent contracts | `POST /api/run/policy` | Return `PolicyMatch` |
| Agent contracts | `POST /api/run/draft` | Return `AppealLetter` |
| Agent contracts | `POST /api/run/voice-script` | Return `VoiceScript` |
| Voice start | `POST /api/call/start` | Start ElevenLabs call or deterministic rehearsal |
| Voice callback | `POST /api/webhooks/elevenlabs` | Convert post-call payload into `CallResult` |
| Tracking | `POST /api/tracking/demo` | Receive or emulate n8n `TrackingPlan` |
| Tracking lookup | `GET /api/tracking/plan/:runId` | Read the persisted run state |
| Synthetic insurer | `POST /api/ivr/*` | Return TwiML for the owned demo IVR |

## Reliability Rules

- The UI always uses redacted, synthetic denial data in the demo path.
- Zod parsing occurs at agent and webhook boundaries.
- Missing Gemini credentials falls back to fixtures; Gemini errors fall back per agent.
- Missing ElevenLabs or n8n configuration does not block the demo.
- A live call can be started without waiting for a webhook; the webhook later attaches the final `CallResult` and `TrackingPlan`.
- Optional Firestore persistence makes run state survive separate serverless instances; the in-memory Map keeps local development simple.
- The owned Twilio IVR is synthetic and must never be presented as a real insurer.

## Production Extensions

These are deliberately outside the current demo implementation:

- Replace the synthetic policy seed with a reviewed insurer-policy corpus and retrieval layer.
- Add real file upload, OCR, and malware/content validation before `DenialLetter` extraction.
- Move long-running calls and n8n retries to a durable queue.
- Use Secret Manager or Vercel encrypted environment variables for provider credentials.
- Add webhook replay protection and a durable idempotency key for each `run_id`.
- Keep clinical evidence extraction behind a separate reviewed workflow; it is not part of the current five-lane demo.
