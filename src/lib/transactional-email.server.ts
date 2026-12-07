type Message = { to: string; subject: string; text: string; html: string; idempotencyKey?: string };

export async function sendTransactionalEmail({ idempotencyKey, ...message }: Message) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.TRANSACTIONAL_EMAIL_FROM;
  if (!key || !from) throw new Error("Transactional email is not configured.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify({ ...message, from, to: [message.to] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Transactional email provider returned ${response.status}.`);
}
