import { createPrivateKey, sign } from "node:crypto";

/**
 * Sign in with Apple does not use a static client secret. The secret is an ES256 JWT
 * signed with the .p8 key from the Apple Developer account, and Apple accepts at most
 * 6 months of validity. We sign it at server start, so a server must restart (any deploy
 * does) at least once every 180 days.
 *
 * https://developer.apple.com/documentation/accountorganizationaldatasharing/creating-a-client-secret
 */
export function createAppleClientSecret({
  teamId,
  keyId,
  clientId,
  privateKey,
}: {
  teamId: string;
  keyId: string;
  clientId: string;
  privateKey: string;
}) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "ES256", kid: keyId };
  const payload = {
    iss: teamId,
    iat: now,
    exp: now + 60 * 60 * 24 * 180,
    aud: "https://appleid.apple.com",
    sub: clientId,
  };

  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode(header)}.${encode(payload)}`;

  // Env files often store the key on one line with literal "\n".
  const key = createPrivateKey(privateKey.replace(/\\n/g, "\n"));
  const signature = sign("sha256", Buffer.from(unsigned), { key, dsaEncoding: "ieee-p1363" });

  return `${unsigned}.${signature.toString("base64url")}`;
}
