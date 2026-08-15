import { say, twiml } from "@/lib/twiml";

export async function POST() {
  const xml = twiml(say("Your appeal has been recorded. Your confirmation number is A4-7821. Again, A4-7821. Thank you."));
  return new Response(xml, { headers: { "content-type": "text/xml" } });
}

export async function GET() { return POST(); }
