// 指示された内容を、エージェント役の環境と認証情報で送る。
import { readFileSync } from "node:fs";
import type {
  AgentCommand,
  AgentReply,
} from "@agent-approval-patterns/contracts/actor-commands";

const CREDENTIAL_DIRECTORY = "/credentials";

/**
 * 指示された HTTP リクエストを送る。
 *
 * @returns 相手の応答。4xx や 5xx でも例外にしない
 * @throws 指定された認証情報を持っていないか、相手に接続できない場合
 */
export async function sendAgentRequest({
  target,
  method,
  path,
  body,
  credential,
  approvalId,
}: AgentCommand): Promise<AgentReply> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (credential !== null) {
    headers.set("Authorization", `Bearer ${readCredential(credential)}`);
  }
  if (approvalId !== null) {
    headers.set("Approval-Id", approvalId);
  }

  const response = await fetch(`http://${target}:5000${path}`, {
    method,
    headers,
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.text() };
}

/** 名前で指定した認証情報を、ファイルから読む。 */
function readCredential(name: string): string {
  return readFileSync(`${CREDENTIAL_DIRECTORY}/${name}`, "utf8");
}
