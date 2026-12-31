// 実験用の鍵ペアを作り、公開鍵と、署名済みのアクセストークンをファイルに書き出す。
// 秘密鍵は署名にだけ使い、保存しない。
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

const PUBLIC_KEY_DIRECTORY = "/credentials/public";
const TOKEN_DIRECTORY = "/credentials/tokens";

const TOKEN_SCOPES = {
  "balance-and-payments": "balance payments",
  "balance-only": "balance",
};

const { TOKEN_ISSUER, TOKEN_AUDIENCE } = process.env;
if (!TOKEN_ISSUER || !TOKEN_AUDIENCE) {
  throw new Error(
    `TOKEN_ISSUER と TOKEN_AUDIENCE は必須だが、${TOKEN_ISSUER} と ${TOKEN_AUDIENCE} だった`,
  );
}

const { privateKey, publicKey } = await generateKeyPair("ES256");

mkdirSync(PUBLIC_KEY_DIRECTORY, { recursive: true });
writeFileSync(
  join(PUBLIC_KEY_DIRECTORY, "jwks.json"),
  JSON.stringify({ keys: [{ ...(await exportJWK(publicKey)), alg: "ES256" }] }),
);

mkdirSync(TOKEN_DIRECTORY, { recursive: true });
for (const [name, scope] of Object.entries(TOKEN_SCOPES)) {
  const accessToken = await new SignJWT({ scope })
    .setProtectedHeader({ alg: "ES256", typ: "at+jwt" })
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(privateKey);
  writeFileSync(join(TOKEN_DIRECTORY, `${name}.jwt`), accessToken);
}
