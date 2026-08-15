import { gather, say, twiml } from "@/lib/twiml";

export async function POST(request: Request) {
  const action = new URL("/api/ivr/confirmation", request.url).toString();
  const xml = twiml(
    say("Thank you. Now provide the administrative appeal summary in thirty seconds.") +
    gather({ action, input: "speech", speechTimeout: "auto", prompt: "Please describe the appeal after the tone." }),
  );
  return new Response(xml, { headers: { "content-type": "text/xml" } });
}

export async function GET(request: Request) { return POST(request); }
