import { afterEach, describe, expect, it } from "vitest";
import { runDemoPlanner } from "./planner";

describe("demo planner", () => {
  afterEach(() => {
    delete process.env.DEMO;
    delete process.env.GEMINI_API_KEY;
  });

  it("fans out, fans in, and leaves tracking queued until a call result", async () => {
    process.env.DEMO = "1";
    const run = await runDemoPlanner();

    expect(run.runtime).toBe("demo");
    expect(run.lanes.map((lane) => lane.id)).toEqual(["intake", "policy", "drafting", "voice", "tracking"]);
    expect(run.lanes.slice(0, 4).every((lane) => lane.status === "done")).toBe(true);
    expect(run.lanes[4].status).toBe("queued");
    expect(run.call_result).toBeNull();
    expect(run.tracking).toBeNull();
  });
});
