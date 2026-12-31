// 本人の API キーを使い、承認か拒否をゲートウェイに送る。
import { readFileSync } from "node:fs";
import type { DecisionCommand } from "@agent-approval-patterns/contracts/actor-commands";

const GATEWAY_URL = "http://gateway:5000";

/**
 * 本人の判断をゲートウェイに送る。
 *
 * @throws 承認が見つからないか、判断済みか、期限切れの場合
 */
export async function sendDecision({
  approvalId,
  decision,
}: DecisionCommand): Promise<void> {
  const approverApiKey = readFileSync("/credentials/approver-api-key", "utf8");
  const path = `/approvals/${approvalId}/${decision}`;
  const response = await fetch(`${GATEWAY_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${approverApiKey}` },
  });
  if (!response.ok) {
    throw new Error(
      `POST ${path} は成功の想定だが、${response.status} だった（${await response.text()}）`,
    );
  }
}
