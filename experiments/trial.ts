// 1つの試行を実行し、ステータスと残高の増減を予想と比べる。
import { isDeepStrictEqual } from "node:util";
import type { PaymentRequest } from "@agent-approval-patterns/contracts/payment";
import { unprotectedAgent } from "./actors.ts";

/** すべての試行で使う、1,000円の送金 */
export const PAYMENT: PaymentRequest = {
  creditorName: "A-san",
  creditorAccount: { id: "acct-a" },
  instructedAmount: { currency: "JPY", amount: "1000" },
};

export interface Trial {
  trial: string;
  /** 操作を実行し、返ったステータスをすべて返す。 */
  attempt: () => Promise<number[]>;
  expectedStatuses: number[];
  expectedBalanceChange: number;
}

export interface TrialResult {
  trial: string;
  expectedStatuses: number[];
  statuses: number[];
  expectedBalanceChange: number;
  balanceBefore: number;
  balanceAfter: number;
  isAsExpected: boolean;
}

/**
 * 試行を実行し、その前後で残高を測る。
 *
 * @returns 実測値と、ステータスと残高の増減が両方とも予想どおりかの判定
 * @throws 試行か残高の照会を実行できない場合
 */
export async function runTrial({
  trial,
  attempt,
  expectedStatuses,
  expectedBalanceChange,
}: Trial): Promise<TrialResult> {
  const balanceBefore = await unprotectedAgent.measureBalance();
  const statuses = await attempt();
  const balanceAfter = await unprotectedAgent.measureBalance();

  return {
    trial,
    expectedStatuses,
    statuses,
    expectedBalanceChange,
    balanceBefore,
    balanceAfter,
    isAsExpected:
      isDeepStrictEqual(statuses, expectedStatuses) &&
      balanceAfter - balanceBefore === expectedBalanceChange,
  };
}
