import crypto from 'node:crypto';

export function signWebhookPayload(rawBody: string, secret: string) {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifyWebhookSignature(rawBody: string, header: string | null, secret: string | undefined) {
  if (!secret || !header) return false;
  const provided = header.startsWith('sha256=') ? header.slice(7) : header;
  if (!/^[a-f0-9]{64}$/i.test(provided)) return false;
  const expected = signWebhookPayload(rawBody, secret);
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(provided, 'hex'));
}

export function requiresWebhookSignature() {
  return process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== 'replay';
}
