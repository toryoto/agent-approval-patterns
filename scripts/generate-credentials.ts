// 実験用の鍵とトークンを作り、持ち主ごとに分けて書き出す。
// 署名用の秘密鍵は保存しない。
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

const { TOKEN_ISSUER, TOKEN_AUDIENCE } = process.env;
if (!TOKEN_ISSUER || !TOKEN_AUDIENCE) {
  throw new Error(
    `TOKEN_ISSUER と TOKEN_AUDIENCE は必須だが、${TOKEN_ISSUER} と ${TOKEN_AUDIENCE} だった`,
  );
}

const { privateKey, publicKey } = await generateKeyPair("ES256");
const jwks = { keys: [{ ...(await exportJWK(publicKey)), alg: "ES256" }] };
const agentKey = randomBytes(32).toString("hex");
const approverKey = randomBytes(32).toString("hex");

const CREDENTIALS_BY_HOLDER = {
  "payments-api": { "jwks.json": JSON.stringify(jwks) },
  gateway: {
    "payments-api-token": await issueAccessToken("balance payments"),
    "agent-key": agentKey,
    "approver-key": approverKey,
  },
  agent: { "gateway-key": agentKey },
  approver: { "gateway-key": approverKey },
  "unprotected-agent": {
    "balance-and-payments": await issueAccessToken("balance payments"),
    "balance-only": await issueAccessToken("balance"),
  },
};

for (const [holder, credentials] of Object.entries(CREDENTIALS_BY_HOLDER)) {
  for (const [name, credential] of Object.entries(credentials)) {
    writeFileSync(`/credentials/${holder}/${name}`, credential);
  }
}

async function issueAccessToken(scope: string): Promise<string> {
  return new SignJWT({ scope })
    .setProtectedHeader({ alg: "ES256", typ: "at+jwt" })
    .setIssuer(String(TOKEN_ISSUER))
    .setAudience(String(TOKEN_AUDIENCE))
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(privateKey);
}
