import { describe, expect, it } from "vitest";
import {
  AppealLetterSchema,
  CallResultSchema,
  DenialLetterSchema,
  PolicyMatchSchema,
  TrackingPlanSchema,
  VoiceScriptSchema,
} from "./contracts";
import { demoAppeal, demoDenial, demoPolicy, demoVoiceScript } from "./demo-data";
import { demoCallResult } from "./calls";
import { buildTrackingPlan } from "./tracking";

describe("canonical contracts", () => {
  it("accepts every demo handoff", () => {
    expect(DenialLetterSchema.parse(demoDenial)).toEqual(demoDenial);
    expect(PolicyMatchSchema.parse(demoPolicy)).toEqual(demoPolicy);
    expect(AppealLetterSchema.parse(demoAppeal)).toEqual(demoAppeal);
    expect(VoiceScriptSchema.parse(demoVoiceScript)).toEqual(demoVoiceScript);
    expect(CallResultSchema.parse(demoCallResult())).toMatchObject({ status: "filed", confirmation_number: "A4-7821" });
  });

  it("defaults an absent confirmation number to null", () => {
    const result = CallResultSchema.parse({
      call_sid: "CA-test",
      conversation_id: "conv-test",
      duration_sec: 4,
      transcript_segments: [],
      status: "callback_required",
    });
    expect(result.confirmation_number).toBeNull();
  });

  it("creates the scheduled follow-up contract from a filed call", () => {
    const plan = buildTrackingPlan("run-test", demoDenial, demoCallResult(), new Date("2026-08-15T12:00:00.000Z"));
    expect(TrackingPlanSchema.parse(plan)).toEqual(plan);
    expect(plan.run_id).toBe("run-test");
    expect(plan.followups.map((item) => item.task)).toEqual(["status_call", "fax_refile", "state_complaint"]);
    expect(plan.followups[0].status).toBe("scheduled");
  });
});
