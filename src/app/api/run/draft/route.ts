import { NextRequest, NextResponse } from 'next/server';
import { AppealLetterSchema } from '@/lib/schemas';
import { MOCK_APPEAL_LETTER } from '@/lib/fallback-data';
import { getGeminiClient, generateContentWithRetry, GEMINI_MODEL } from '@/lib/gemini';
import { DRAFTING_SYSTEM_INSTRUCTION } from '@/lib/prompts/drafting';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);

    if (!body || !body.denial || !body.policy) {
      return NextResponse.json({ error: 'denial and policy are required' }, { status: 400 });
    }

    const { denial, policy } = body;
    const apiKey = process.env.GEMINI_API_KEY;
    const isDemoMode = process.env.DEMO === '1' || !apiKey;

    if (isDemoMode) {
      return NextResponse.json(MOCK_APPEAL_LETTER, {
        headers: {
          'X-Lane-Source': 'demo cache',
        },
      });
    }

    const ai = getGeminiClient();

    const todayLong = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    const userPrompt = `Draft an administrative appeal letter for the following.

TODAY'S DATE: ${todayLong}
Use exactly this date as the letter date. Do not invent any other date.

DENIAL LETTER:
${JSON.stringify(denial, null, 2)}

MATCHED POLICY:
${JSON.stringify(policy, null, 2)}

Use the patient's initials from denial.patient_name_redacted (e.g. "R. R.") in the letter subject and body. Quote the denial reason. Quote a policy clause only if the matched policy above includes quoted clause text; if it has no pulled_clauses, rely on the denial notice's own cited policy section instead and never invent policy language. Ask the insurer to identify any missing administrative document or date range. Do not state or predict whether the request will be approved.`;

    const response = await generateContentWithRetry(ai, {
      model: GEMINI_MODEL,
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      config: {
        systemInstruction: DRAFTING_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            to_address: { type: 'STRING' },
            subject: { type: 'STRING' },
            body_markdown: { type: 'STRING' },
            citations: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  source: { type: 'STRING' },
                  claim: { type: 'STRING' },
                  page: { type: 'INTEGER' },
                  evidence_id: { type: 'STRING' },
                },
                required: ['source', 'claim'],
              },
            },
            short_summary_for_voice: { type: 'STRING' },
          },
          required: ['to_address', 'subject', 'body_markdown', 'citations', 'short_summary_for_voice'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error('Empty response from Gemini API');
    }

    const parsedJson = JSON.parse(text);
    const validated = AppealLetterSchema.parse(parsedJson);

    return NextResponse.json(validated, {
      headers: {
        'X-Lane-Source': 'live',
      },
    });
  } catch (error: any) {
    console.error('Error in draft route:', error);
    return NextResponse.json(MOCK_APPEAL_LETTER, {
      headers: {
        'X-Lane-Source': 'demo cache',
        'X-Lane-Error': error.message || 'unknown',
      },
    });
  }
}
