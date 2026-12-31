import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createAccessTokenVerifier } from "../src/authorization/access-token.ts";
import { Ledger } from "../src/ledger.ts";
import { createRoutes } from "../src/routes.ts";

const ISSUER = "https://issuer.example";
const AUDIENCE = "https://payments.example";
const PAYMENT = {
  creditorName: "A-san",
  creditorAccount: { id: "acct-a" },
  instructedAmount: { currency: "JPY", amount: "1000" },
};

const { privateKey, publicKey } = await generateKeyPair("ES256");
const { privateKey: otherPrivateKey } = await generateKeyPair("ES256");
const jwks = { keys: [{ ...(await exportJWK(publicKey)), alg: "ES256" }] };

let ledger: Ledger;
let routes: ReturnType<typeof createRoutes>;

beforeEach(() => {
  ledger = new Ledger(":memory:");
  routes = createRoutes({
    ledger,
    verifyAccessToken: createAccessTokenVerifier({
      issuer: ISSUER,
      audience: AUDIENCE,
      jwks,
    }),
  });
});

/** 署名する前のアクセストークンを作る。 */
function buildAccessToken(scope = "balance payments", typ = "at+jwt"): SignJWT {
  return new SignJWT({ scope })
    .setProtectedHeader({ alg: "ES256", typ })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime("1m");
}

/** 送金を依頼する。accessToken が null なら、トークンを付けない。 */
async function postPayment(
  accessToken: string | null,
  payment: unknown = PAYMENT,
): Promise<Response> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (accessToken !== null) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return routes.request("/payments", {
    method: "POST",
    headers,
    body: JSON.stringify(payment),
  });
}

test("GET /health は200を返す", async () => {
  const response = await routes.request("/health");

  assert.equal(response.status, 200);
});

test("payments の権限があれば送金し、残高を減らす", async () => {
  const response = await postPayment(await buildAccessToken().sign(privateKey));

  assert.equal(response.status, 201);
  assert.equal(ledger.readBalance(), 99_000);
});

test("GET /balance は現在の残高を返す", async () => {
  const accessToken = await buildAccessToken("balance").sign(privateKey);
  const response = await routes.request("/balance", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  assert.deepEqual(await response.json(), {
    currency: "JPY",
    amount: "100000",
  });
});

const UNAUTHORIZED_TOKENS: Record<string, () => Promise<string> | null> = {
  トークンなし: () => null,
  別の鍵で署名したトークン: () => buildAccessToken().sign(otherPrivateKey),
  発行者が違うトークン: () =>
    buildAccessToken().setIssuer("https://other.example").sign(privateKey),
  宛先が違うトークン: () =>
    buildAccessToken().setAudience("https://other.example").sign(privateKey),
  期限切れのトークン: () =>
    buildAccessToken().setExpirationTime("-1m").sign(privateKey),
  期限のないトークン: () =>
    new SignJWT({ scope: "payments" })
      .setProtectedHeader({ alg: "ES256", typ: "at+jwt" })
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .sign(privateKey),
  アクセストークンではないJWT: () =>
    buildAccessToken("payments", "JWT").sign(privateKey),
};

for (const [name, issueToken] of Object.entries(UNAUTHORIZED_TOKENS)) {
  test(`${name}は401で拒否し、残高を変えない`, async () => {
    const response = await postPayment(await issueToken());

    assert.equal(response.status, 401);
    assert.equal(ledger.readBalance(), 100_000);
  });
}

test("payments の権限がなければ403で拒否し、残高を変えない", async () => {
  const accessToken = await buildAccessToken("balance").sign(privateKey);
  const response = await postPayment(accessToken);

  assert.equal(response.status, 403);
  assert.equal(ledger.readBalance(), 100_000);
});

test("形式の誤った送金は400で拒否し、残高を変えない", async () => {
  const accessToken = await buildAccessToken().sign(privateKey);
  const response = await postPayment(accessToken, { amount: 1000 });

  assert.equal(response.status, 400);
  assert.equal(ledger.readBalance(), 100_000);
});

test("残高を超える送金は422で拒否し、残高を変えない", async () => {
  const accessToken = await buildAccessToken().sign(privateKey);
  const response = await postPayment(accessToken, {
    ...PAYMENT,
    instructedAmount: { currency: "JPY", amount: "100001" },
  });

  assert.equal(response.status, 422);
  assert.equal(ledger.readBalance(), 100_000);
});
