import { gather, redirect, say, twiml } from "@/lib/twiml";

export async function POST(request: Request) {
  const body = await request.text();
  const digit = new URLSearchParams(body).get("Digits");
  const next = new URL("/api/ivr/member-id", request.url).toString();
  const xml = digit === "3"
    ? twiml(gather({ action: next, input: "dtmf speech", speechTimeout: "auto", prompt: "You reached appeals. Please provide the last four digits of the member ID." }))
    : twiml(say("For this demo, choose appeals by pressing 3.") + redirect(new URL("/api/ivr/answer", request.url).toString()));
  return new Response(xml, { headers: { "content-type": "text/xml" } });
}

export async function GET(request: Request) { return POST(request); }
