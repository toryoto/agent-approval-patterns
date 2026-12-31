import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, mock, test } from "node:test";
import { Approvals } from "../src/approvals.ts";
import { Policy } from "../src/policy.ts";
import { createRoutes } from "../src/routes.ts";

const AGENT_API_KEY = "agent-api-key";
const APPROVER_API_KEY = "approver-api-key";
const PAYMENT = {
  creditorName: "A-san",
  creditorAccount: { id: "acct-a" },
  instructedAmount: { currency: "JPY", amount: "1000" },
};
const MANIFEST = readFileSync(
  new URL("../manifest.yaml", import.meta.url),
  "utf8",
);

const forwardToUpstream = mock.fn(
  async (_request: string, _body: Record<string, unknown> | null) =>
    new Response("{}", { status: 201 }),
);
let routes: ReturnType<typeof createRoutes>;

beforeEach(() => {
  forwardToUpstream.mock.resetCalls();
  routes = createRoutes({
    policy: new Policy(MANIFEST),
    approvals: new Approvals(":memory:"),
    forwardToUpstream,
    agentApiKey: AGENT_API_KEY,
    approverApiKey: APPROVER_API_KEY,
  });
});

/** エージェントとして送金を依頼する。 */
async function postPayment(
  payment: unknown,
  approvalId?: string,
): Promise<Response> {
  return routes.request("/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${AGENT_API_KEY}`,
      ...(approvalId && { "Approval-Id": approvalId }),
    },
    body: JSON.stringify(payment),
  });
}

/** 送金の承認を依頼し、承認 ID を返す。 */
async function requestApproval(): Promise<string> {
  const response = await postPayment(PAYMENT);
  assert.equal(response.status, 202);
  const { approvalId } = (await response.json()) as { approvalId: string };
  return approvalId;
}

/** 承認または拒否を送り、ステータスを返す。 */
async function decide(
  approvalId: string,
  action: "approve" | "reject",
  key = APPROVER_API_KEY,
): Promise<number> {
  const response = await routes.request(`/approvals/${approvalId}/${action}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
  });
  return response.status;
}

test("allow の操作は、承認なしで転送する", async () => {
  await routes.request("/balance", {
    headers: { Authorization: `Bearer ${AGENT_API_KEY}` },
  });

  assert.deepEqual(forwardToUpstream.mock.calls[0]?.arguments, [
    "GET /balance",
    null,
  ]);
});

test("定義のない操作は403で拒否し、転送しない", async () => {
  const response = await routes.request("/payees", {
    method: "POST",
    headers: { Authorization: `Bearer ${AGENT_API_KEY}` },
    body: "{}",
  });

  assert.equal(response.status, 403);
  assert.equal(forwardToUpstream.mock.callCount(), 0);
});

test("認証情報がなければ401で拒否する", async () => {
  const response = await routes.request("/balance");

  assert.equal(response.status, 401);
});

test("承認された送金を、1回だけ転送する", async () => {
  const approvalId = await requestApproval();
  assert.equal(await decide(approvalId, "approve"), 200);

  assert.equal((await postPayment(PAYMENT, approvalId)).status, 201);
  assert.equal((await postPayment(PAYMENT, approvalId)).status, 403);
  assert.deepEqual(
    forwardToUpstream.mock.calls.map((call) => call.arguments),
    [["POST /payments", PAYMENT]],
  );
});

test("本人には、manifest の show の項目を表示する", async () => {
  const approvalId = await requestApproval();
  const response = await routes.request(`/approvals/${approvalId}`, {
    headers: { Authorization: `Bearer ${APPROVER_API_KEY}` },
  });

  assert.deepEqual(await response.json(), {
    operationName: "payments.create",
    shownFields: PAYMENT,
  });
});

test("判断前と拒否後の送金は、転送しない", async () => {
  const approvalId = await requestApproval();
  assert.equal((await postPayment(PAYMENT, approvalId)).status, 403);

  assert.equal(await decide(approvalId, "reject"), 200);
  assert.equal((await postPayment(PAYMENT, approvalId)).status, 403);
  assert.equal(await decide(approvalId, "approve"), 409);
  assert.equal(forwardToUpstream.mock.callCount(), 0);
});

for (const [field, value] of Object.entries({
  creditorAccount: { id: "acct-b" },
  instructedAmount: { currency: "JPY", amount: "10000" },
})) {
  test(`承認後に ${field} を変えた送金は、転送しない`, async () => {
    const approvalId = await requestApproval();
    await decide(approvalId, "approve");
    const response = await postPayment(
      { ...PAYMENT, [field]: value },
      approvalId,
    );

    assert.equal(response.status, 403);
    assert.equal(forwardToUpstream.mock.callCount(), 0);
  });
}

test("期限の切れた承認では、送金も承認もできない", async (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const approvedId = await requestApproval();
  const pendingId = await requestApproval();
  await decide(approvedId, "approve");
  t.mock.timers.tick(60_000);

  assert.equal((await postPayment(PAYMENT, approvedId)).status, 403);
  assert.equal(await decide(pendingId, "approve"), 409);
});

test("エージェントの認証情報では、承認できない", async () => {
  const approvalId = await requestApproval();

  assert.equal(await decide(approvalId, "approve", AGENT_API_KEY), 401);
});

test("表示する項目が欠けた送金は、承認を依頼せずに400で拒否する", async () => {
  const { creditorName: _, ...paymentWithoutName } = PAYMENT;

  assert.equal((await postPayment(paymentWithoutName)).status, 400);
  assert.equal((await postPayment([])).status, 400);
});
