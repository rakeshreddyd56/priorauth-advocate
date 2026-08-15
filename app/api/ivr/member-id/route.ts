import { gather, say, twiml } from "@/lib/twiml";

export async function POST(request: Request) {
  const action = new URL("/api/ivr/describe", request.url).toString();
  const xml = twiml(
    say("Thank you. We only need the last four digits for this simulated call.") +
    gather({ action, input: "dtmf speech", speechTimeout: "auto", prompt: "Please say or enter the last four digits of the member ID." }),
  );
  return new Response(xml, { headers: { "content-type": "text/xml" } });
}

export async function GET(request: Request) { return POST(request); }
