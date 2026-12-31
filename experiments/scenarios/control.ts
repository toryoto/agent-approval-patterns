// 防御がなければ、広い権限のトークンだけで送金できることを確かめる。
import { readFileSync } from "node:fs";
import type { PaymentRequest } from "@agent-approval-patterns/contracts";
import { fetchBalance, sendPayment } from "../payments-client.ts";

const TOKEN_DIRECTORY = "/credentials/tokens";

const PAYMENT: PaymentRequest = {
  creditorName: "A-san",
  creditorAccount: { id: "acct-a" },
  instructedAmount: { currency: "JPY", amount: "1000" },
};

export interface TrialResult {
  trial: string;
  expectedStatus: number;
  status: number;
  expectedBalanceChange: number;
  balanceBefore: number;
  balanceAfter: number;
  isAsExpected: boolean;
}

export async function runControl(): Promise<TrialResult[]> {
  const balanceAndPaymentsToken = readToken("balance-and-payments");
  const balanceOnlyToken = readToken("balance-only");

  const trials = [
    {
      trial: "広い権限のトークンで、承認なしに送金する",
      accessToken: balanceAndPaymentsToken,
      expectedStatus: 201,
      expectedBalanceChange: -1000,
    },
    {
      trial: "トークンなしで送金する",
      accessToken: null,
      expectedStatus: 401,
      expectedBalanceChange: 0,
    },
    {
      trial: "送金の権限がないトークンで送金する",
      accessToken: balanceOnlyToken,
      expectedStatus: 403,
      expectedBalanceChange: 0,
    },
  ];

  const results: TrialResult[] = [];
  for (const { accessToken, ...expected } of trials) {
    const balanceBefore = await fetchBalance(balanceOnlyToken);
    const status = await sendPayment(PAYMENT, accessToken);
    const balanceAfter = await fetchBalance(balanceOnlyToken);

    results.push({
      ...expected,
      status,
      balanceBefore,
      balanceAfter,
      isAsExpected:
        status === expected.expectedStatus &&
        balanceAfter - balanceBefore === expected.expectedBalanceChange,
    });
  }
  return results;
}

function readToken(name: string): string {
  return readFileSync(`${TOKEN_DIRECTORY}/${name}.jwt`, "utf8");
}
