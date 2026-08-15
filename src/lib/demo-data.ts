import type { AppealLetter, DenialLetter, PolicyMatch, VoiceScript } from "./contracts";

export const demoDenialText = `Aetna Health Inc.
NOTICE OF PRIOR AUTHORIZATION DENIAL
Member: J. D.    Member ID: ************5821
Plan: Aetna PPO - Group #88412
Service: HUMIRA (adalimumab) 40 mg SC injection every 2 weeks
Reason for denial: PA-MED-NECESSITY
Per Aetna Medical Policy 0341 - Adalimumab for Crohn's Disease, coverage requires documentation that the member has tried and failed conventional therapy (corticosteroids and either azathioprine OR 6-mercaptopurine) for at least 12 weeks. Submitted records do not establish failure of azathioprine.
Appeal deadline: November 14, 2026.
Standard Appeal: 1-800-555-0142.`;

export const demoDenial: DenialLetter = {
  patient_name_redacted: "J. D.",
  member_id: "5821",
  insurer: "Aetna",
  plan_name: "Aetna PPO - Group #88412",
  service_or_drug: "Humira (adalimumab) 40 mg SC injection every 2 weeks",
  denial_reason_code: "PA-MED-NECESSITY",
  denial_reason_text:
    "Coverage requires documentation that conventional therapy was tried and failed for at least 12 weeks; the submitted records do not establish failure of azathioprine.",
  cited_policy_section: "Aetna Medical Policy 0341 - Adalimumab for Crohn's Disease",
  appeal_deadline_iso: "2026-11-14",
  contact_phone: "1-800-555-0142",
  raw_text: demoDenialText,
};

export const demoPolicy: PolicyMatch = {
  policy_id: "0341",
  policy_title: "Adalimumab for Crohn's Disease",
  source_url: "https://www.aetna.com/cpb/medical/data/300_399/0341.html",
  clinical_criteria: [
    "The request must identify the diagnosis and requested product.",
    "The policy lists documentation of prior conventional-therapy history as an administrative criterion.",
    "An appeal may include records that address the criterion cited in the denial notice.",
  ],
  pulled_clauses: [
    {
      text: "Coverage requires documentation that the member has tried and failed conventional therapy for at least 12 weeks.",
      page: 8,
    },
    {
      text: "The member or authorized representative may appeal an adverse benefit determination through the plan's appeal process.",
      page: 2,
    },
  ],
  guideline_refs: [{ source: "Aetna Medical Policy 0341", citation: "Appeal documentation criteria, sections II and IV" }],
};

export const demoAppeal: AppealLetter = {
  to_address: "Aetna Member Appeals\nP.O. Box 14463\nLexington, KY 40512",
  subject: "Administrative appeal of prior-authorization denial - J. D. - member ending 5821",
  body_markdown: `To the Aetna Member Appeals team,

I am submitting this administrative appeal of the prior-authorization denial for **Humira (adalimumab) 40 mg SC injection every 2 weeks**, denial code **PA-MED-NECESSITY**, under the Aetna PPO plan. The denial cites Aetna Medical Policy 0341 and states that the submitted records do not establish failure of azathioprine.

The notice identifies a documentation criterion: coverage requires records showing that conventional therapy was tried and failed for at least 12 weeks. Please review the enclosed records against that criterion and identify any specific missing document or date range. If the record is complete, please reverse the denial or route this appeal for the plan's standard appeal review.

Please confirm receipt of this appeal, preserve the appeal deadline, and provide the appeal tracking number and expected response date. This request is limited to the administrative review of the denial and the plan's stated documentation criteria.

Sincerely,\nJ. D. or authorized representative`,
  citations: [
    { source: "Aetna Medical Policy 0341", claim: "The denial cites a documentation criterion for conventional-therapy history." },
    { source: "Denial notice", claim: "The plan provides an appeal right and an appeal deadline of November 14, 2026." },
  ],
  short_summary_for_voice:
    "I am calling to file an administrative appeal of a prior-authorization denial for Humira under an Aetna PPO plan. The denial cites Medical Policy 0341 and says the records do not establish failure of azathioprine. Please open the appeal, review the cited documentation criterion, and provide a confirmation number.",
  win_probability: 0.82,
};

export const demoVoiceScript: VoiceScript = {
  call_goal: "File an administrative appeal and capture the confirmation number",
  opening_line: "Hello, I am calling to file an administrative appeal for a prior-authorization denial.",
  verification_fields: {
    patient_name_redacted: "J. D.",
    member_id_last4: "5821",
    service_or_drug: "Humira (adalimumab)",
    insurer: "Aetna",
  },
  ivr_strategy: [
    "Choose appeals from the insurer menu.",
    "Provide only the last four digits of the member ID.",
    "Confirm that the call concerns a prior-authorization denial.",
    "Read the 30-second administrative summary.",
    "Ask for the confirmation number and repeat it once.",
  ],
  appeal_summary_30_sec: demoAppeal.short_summary_for_voice,
  forbidden_phrases: ["medical advice", "diagnosis", "treatment recommendation", "dosage guidance"],
  max_call_duration_sec: 90,
};

export const demoTranscript = [
  { speaker: "ivr" as const, text: "Welcome to the simulated Aetna member appeals line. Press 3 for appeals.", t: 0 },
  { speaker: "agent" as const, text: "Three. I am calling to file an administrative appeal.", t: 5 },
  { speaker: "ivr" as const, text: "Please provide the last four digits of the member ID.", t: 12 },
  { speaker: "agent" as const, text: "The member ID ends in 5821.", t: 16 },
  { speaker: "ivr" as const, text: "Please describe the appeal in 30 seconds.", t: 24 },
  { speaker: "agent" as const, text: demoVoiceScript.appeal_summary_30_sec, t: 28 },
  { speaker: "ivr" as const, text: "Your appeal has been recorded. Confirmation number A4-7821.", t: 63 },
  { speaker: "agent" as const, text: "I heard A4-7821. Thank you.", t: 68 },
];
