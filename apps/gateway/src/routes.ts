import { type Context, Hono } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import type { Approvals, RequestFields } from "./approvals.ts";
import type { ApprovalRule, Policy } from "./policy.ts";
import type { UpstreamForwarder } from "./upstream.ts";

const APPROVAL_ID_HEADER = "Approval-Id";

export interface RoutesDependencies {
  policy: Policy;
  approvals: Approvals;
  forwardToUpstream: UpstreamForwarder;
  /** エージェントがゲートウェイを呼ぶための API キー */
  agentApiKey: string;
  /** 本人が承認・拒否するための API キー。本人のログインの代わりに使う */
  approverApiKey: string;
}

/**
 * ゲートウェイのルートを作る。
 * /approvals は approverApiKey、それ以外は agentApiKey を持つ呼び出し元だけが使える。
 */
export function createRoutes(dependencies: RoutesDependencies): Hono {
  const routes = new Hono();

  routes.get("/health", (c) => c.json({ status: "ok" }));
  routes.route("/approvals", createApprovalRoutes(dependencies));
  // 操作の扱いは manifest だけで決めるため、/payments などの専用ルートは作らず、
  // すべて enforcePolicy に渡す。
  routes.all("*", bearerAuth({ token: dependencies.agentApiKey }), (c) =>
    enforcePolicy(c, dependencies),
  );

  return routes;
}

/** 本人だけが使える、承認の確認と判断のルートを作る。 */
function createApprovalRoutes({
  approvals,
  approverApiKey,
}: RoutesDependencies): Hono {
  const routes = new Hono();
  routes.use(bearerAuth({ token: approverApiKey }));

  routes.get("/:id", (c) => {
    const pending = approvals.findPending(c.req.param("id"));
    return pending ? c.json(pending) : c.json({ error: "not_pending" }, 404);
  });

  const DECISIONS = { approve: "approved", reject: "rejected" } as const;
  for (const [action, decision] of Object.entries(DECISIONS)) {
    routes.post(`/:id/${action}`, (c) =>
      approvals.recordDecision(c.req.param("id"), decision)
        ? c.json({ decision })
        : c.json({ error: "not_pending" }, 409),
    );
  }

  return routes;
}

/** manifest に従い、依頼を拒否するか、本人の承認を求めるか、送金APIへ転送する。 */
async function enforcePolicy(
  c: Context,
  { policy, approvals, forwardToUpstream }: RoutesDependencies,
): Promise<Response> {
  const operation = policy.findOperation(c.req.method, c.req.path);
  if (!operation || operation.decision === "deny") {
    return c.json({ error: "operation_denied" }, 403);
  }

  const body = c.req.method === "GET" ? null : await parseJsonObject(c);
  if (body === undefined) {
    return c.json({ error: "invalid_json_object" }, 400);
  }

  if (operation.decision !== "ask") {
    return forwardToUpstream(operation.request, body);
  }

  const { name: operationName, approval: rule } = operation;
  if (!body || !hasShownFields(body, rule)) {
    return c.json({ error: "missing_approval_fields" }, 400);
  }

  const boundFields = pickFields(body, rule.bind);
  const approvalId = c.req.header(APPROVAL_ID_HEADER);
  if (approvalId === undefined) {
    const newApprovalId = approvals.createPending({
      operationName,
      shownFields: pickFields(body, rule.show),
      boundFields,
      expiresInSeconds: rule.expires_in,
    });
    return c.json({ approvalId: newApprovalId }, 202);
  }

  // 同じ承認の依頼が同時に届いても二重に送金しないように、ゲートウェイは転送の前に承認を使用済みにする。
  // そのため、転送に失敗した場合も、エージェントは承認を取り直す必要がある。
  if (!approvals.consume(approvalId, operationName, boundFields)) {
    return c.json({ error: "approval_not_usable" }, 403);
  }
  return forwardToUpstream(operation.request, body);
}

/** 本文を JSON のオブジェクトとして読む。オブジェクトでなければ undefined を返す。 */
async function parseJsonObject(c: Context): Promise<RequestFields | undefined> {
  const body: unknown = await c.req.json().catch(() => undefined);
  const isObject =
    typeof body === "object" && body !== null && !Array.isArray(body);
  return isObject ? (body as RequestFields) : undefined;
}

/** 本人に表示する項目が、本文にすべてあるかを返す。 */
function hasShownFields(body: RequestFields, { show }: ApprovalRule): boolean {
  return show.every((field) => Object.hasOwn(body, field));
}

/** 本文から、指定した項目だけを取り出す。 */
function pickFields(body: RequestFields, fields: string[]): RequestFields {
  return Object.fromEntries(fields.map((field) => [field, body[field]]));
}
