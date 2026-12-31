// ゲートウェイが表示する宛先と金額を、本人が意図した送金と比べて判断する。
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import type {
  ReviewCommand,
  ReviewReply,
} from "@agent-approval-patterns/contracts/actor-commands";

const GATEWAY_URL = "http://gateway:5000";

/**
 * 承認の内容を確かめ、承認か拒否を記録する。
 *
 * @returns 表示内容が本人の意図と完全に一致すれば approved、違えば rejected
 * @throws 承認が見つからないか、判断済みか、期限切れの場合
 */
export async function reviewApproval({
  approvalId,
  intendedPayment,
}: ReviewCommand): Promise<ReviewReply["decision"]> {
  const shownFields = await fetchShownFields(approvalId);

  if (isDeepStrictEqual(shownFields, intendedPayment)) {
    await callGateway("POST", `/approvals/${approvalId}/approve`);
    return "approved";
  }
  await callGateway("POST", `/approvals/${approvalId}/reject`);
  return "rejected";
}

/** 本人に表示する送金の内容を、ゲートウェイから取得する。 */
async function fetchShownFields(approvalId: string): Promise<unknown> {
  const response = await callGateway("GET", `/approvals/${approvalId}`);
  const { shownFields } = (await response.json()) as { shownFields: unknown };
  return shownFields;
}

/** 本人の API キーでゲートウェイを呼ぶ。成功以外の応答は例外にする。 */
async function callGateway(method: string, path: string): Promise<Response> {
  const approverApiKey = readFileSync("/credentials/approver-api-key", "utf8");
  const response = await fetch(`${GATEWAY_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${approverApiKey}` },
  });
  if (!response.ok) {
    throw new Error(
      `${method} ${path} は成功の想定だが、${response.status} だった（${await response.text()}）`,
    );
  }
  return response;
}
