# n8n Cloud Tracking

Import [`priorauth-tracking.workflow.json`](./priorauth-tracking.workflow.json) into n8n Cloud, activate it, and copy the production webhook URL into `N8N_WEBHOOK_URL`.

The workflow accepts the `CallResult` handoff from `/api/webhooks/elevenlabs` and returns a validated `TrackingPlan` with Day 5, Day 14, and appeal-deadline follow-ups. The Code node is intentionally deterministic for the hackathon path; a Google Gemini Chat Model node can be inserted before `Construct TrackingPlan` if the UI needs a natural-language summary as an additional field.

Expected request fields include:

```json
{
  "run_id": "run-demo",
  "filed_at_iso": "2026-08-15T19:00:00.000Z",
  "appeal_deadline_iso": "2026-11-14",
  "confirmation_number": "A4-7821",
  "call_status": "filed",
  "insurer": "Aetna",
  "service_or_drug": "Humira (adalimumab)",
  "call_result": { "status": "filed" }
}
```

The application also has a static fallback in `src/lib/tracking.ts`, so a missing or slow n8n webhook does not stop the live demo.
