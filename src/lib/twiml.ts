function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function twiml(body: string) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`;
}

export function say(text: string) {
  return `<Say voice="Polly.Joanna">${escapeXml(text)}</Say>`;
}

export function gather(args: { action: string; input: string; numDigits?: number; speechTimeout?: string; prompt: string }) {
  const attributes = [
    `input="${escapeXml(args.input)}"`,
    `action="${escapeXml(args.action)}"`,
    `method="POST"`,
    args.numDigits ? `numDigits="${args.numDigits}"` : "",
    args.speechTimeout ? `speechTimeout="${args.speechTimeout}"` : "",
  ].filter(Boolean).join(" ");
  return `<Gather ${attributes}>${say(args.prompt)}</Gather>`;
}

export function redirect(url: string) {
  return `<Redirect method="POST">${escapeXml(url)}</Redirect>`;
}
