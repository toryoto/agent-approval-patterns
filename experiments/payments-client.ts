// 送金APIを直接呼び出す。
import type { PaymentRequest } from "@agent-approval-patterns/contracts";

const PAYMENTS_API_URL = "http://payments-api:5000";

/** 送金を依頼し、HTTPステータスを返す。accessToken が null なら、トークンを付けない。 */
export async function sendPayment(
  payment: PaymentRequest,
  accessToken: string | null,
): Promise<number> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (accessToken !== null) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${PAYMENTS_API_URL}/payments`, {
    method: "POST",
    headers,
    body: JSON.stringify(payment),
  });
  await response.body?.cancel();
  return response.status;
}

export async function fetchBalance(accessToken: string): Promise<number> {
  const response = await fetch(`${PAYMENTS_API_URL}/balance`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (response.status !== 200) {
    throw new Error(
      `残高の照会は200の想定だが、${response.status} だった（${await response.text()}）`,
    );
  }

  const balance = (await response.json()) as { amount: string };
  return Number(balance.amount);
}
