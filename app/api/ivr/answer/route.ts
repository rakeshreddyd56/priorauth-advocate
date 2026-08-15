import { gather, say, twiml } from "@/lib/twiml";

export async function POST(request: Request) {
  const url = new URL("/api/ivr/menu", request.url).toString();
  const xml = twiml(
    say("Welcome to the simulated Aetna member appeals line. This is a demo IVR, not a real insurer.") +
    gather({ action: url, input: "dtmf", numDigits: 1, prompt: "Press 1 for benefits. Press 2 for claims. Press 3 for appeals." }),
  );
  return new Response(xml, { headers: { "content-type": "text/xml" } });
}

export async function GET(request: Request) {
  return POST(request);
}
