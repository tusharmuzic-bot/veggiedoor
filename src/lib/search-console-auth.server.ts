import { sign } from "node:crypto";
import { z } from "zod";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const credentialsSchema = z.object({ client_email: z.string().email(), private_key: z.string().min(1) });
const tokenSchema = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() });
let cachedToken: { accessToken: string; validUntil: number } | undefined;

export async function getSearchConsoleAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.validUntil > now) return cachedToken.accessToken;

  const settings = process.env.GOOGLE_SEARCH_CONSOLE_SERVICE_ACCOUNT_JSON;
  if (!settings) throw new Error("Google Search Console is not configured.");

  let credentials: z.infer<typeof credentialsSchema>;
  try {
    credentials = credentialsSchema.parse(JSON.parse(settings));
  } catch {
    throw new Error("Search Console service account settings are invalid.");
  }
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT" });
  const claims = encode({
    iss: credentials.client_email,
    scope: "https://www.googleapis.com/auth/webmasters",
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  });
  const unsigned = `${header}.${claims}`;
  let signature: string;
  try {
    signature = sign("RSA-SHA256", Buffer.from(unsigned), credentials.private_key).toString("base64url");
  } catch {
    throw new Error("Search Console service account signing key is invalid.");
  }
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Search Console authorization failed (${response.status}).`);

  const { access_token, expires_in } = tokenSchema.parse(await response.json());
  cachedToken = { accessToken: access_token, validUntil: now + expires_in - 60 };
  return access_token;
}
