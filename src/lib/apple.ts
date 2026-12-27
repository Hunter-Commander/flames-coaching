import "server-only";
import { createPrivateKey, sign } from "node:crypto";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const DAY = 86400;

/**
 * Apple has no fixed secret. It wants a token signed with the app's key, valid for six months at most.
 * This signs a new one whenever the server starts, so there is nothing to renew by hand. Null when a value is missing or wrong.
 */
export function appleSecret() {
  const { APPLE_CLIENT_ID: sub, APPLE_TEAM_ID: iss, APPLE_KEY_ID: kid, APPLE_PRIVATE_KEY: pem } = process.env;
  if (!sub || !iss || !kid || !pem) return null;
  try {
    // Some places store the key's line breaks as \n, or lose them.
    const body = pem.replace(/\\n/g, "\n").replace(/-----[^-]+-----/g, "").replace(/\s/g, "");
    const key = createPrivateKey({ key: Buffer.from(body, "base64"), format: "der", type: "pkcs8" }), now = Math.floor(Date.now() / 1000);
    const text = `${b64({ alg: "ES256", kid: kid.trim() })}.${b64({ iss: iss.trim(), iat: now, exp: now + 170 * DAY, aud: "https://appleid.apple.com", sub: sub.trim() })}`;
    return { clientId: sub.trim(), clientSecret: `${text}.${sign("sha256", Buffer.from(text), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}` };
  } catch {
    console.error("APPLE_PRIVATE_KEY can't be read, so Apple sign-in is off.");
    return null;
  }
}
