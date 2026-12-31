import { paymentRequestSchema } from "@agent-approval-patterns/contracts/payment";
import { Hono } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { defineMiddleware } from "hono/handler";
import { validator } from "hono/validator";
import type { JWTPayload } from "jose";
import type { AccessTokenVerifier } from "./authorization/access-token.ts";
import { hasScope } from "./authorization/scope.ts";
import type { Ledger } from "./ledger.ts";

interface AuthorizedEnv {
  Variables: { accessTokenPayload: JWTPayload };
}

export interface RoutesDependencies {
  verifyAccessToken: AccessTokenVerifier;
  ledger: Ledger;
}

/** 送金APIのルートを作る。/health 以外は、有効なアクセストークンと、操作に応じた scope を必要とする。 */
export function createRoutes({
  verifyAccessToken,
  ledger,
}: RoutesDependencies): Hono<AuthorizedEnv> {
  const routes = new Hono<AuthorizedEnv>();

  const authenticate = bearerAuth<AuthorizedEnv>({
    verifyToken: async (accessToken, c) => {
      const payload = await verifyAccessToken(accessToken);
      if (payload === null) {
        return false;
      }
      c.set("accessTokenPayload", payload);
      return true;
    },
  });

  routes.get("/health", (c) => c.json({ status: "ok" }));

  routes.get("/balance", authenticate, requireScope("balance"), (c) =>
    c.json({ currency: "JPY", amount: String(ledger.readBalance()) }),
  );

  routes.post(
    "/payments",
    authenticate,
    requireScope("payments"),
    validatePaymentRequest,
    (c) => {
      const payment = c.req.valid("json");
      if (!ledger.withdraw(Number(payment.instructedAmount.amount))) {
        return c.json({ error: "insufficient_funds" }, 422);
      }
      return c.json(payment, 201);
    },
  );

  return routes;
}

/** トークンに必要な scope がなければ403を返すミドルウェアを作る。 */
function requireScope(requiredScope: string) {
  return defineMiddleware<AuthorizedEnv>(async (c, next) => {
    if (!hasScope(c.get("accessTokenPayload"), requiredScope)) {
      return c.json({ error: "insufficient_scope" }, 403, {
        "WWW-Authenticate": `Bearer error="insufficient_scope", scope="${requiredScope}"`,
      });
    }
    await next();
  });
}

const validatePaymentRequest = validator("json", (body, c) => {
  const parsed = paymentRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "invalid_payment_request" }, 400);
  }
  return parsed.data;
});
