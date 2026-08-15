import { describe, expect, it } from "vitest";
import { gather, say, twiml } from "./twiml";

describe("Twilio IVR helpers", () => {
  it("escapes spoken text and emits a gather action", () => {
    const xml = twiml(
      say("A&B <demo>") +
      gather({ action: "https://example.test/ivr", input: "dtmf", numDigits: 1, prompt: "Press 3 for appeals." }),
    );
    expect(xml).toContain("A&amp;B &lt;demo&gt;");
    expect(xml).toContain('action="https://example.test/ivr"');
    expect(xml).toContain('numDigits="1"');
  });
});
