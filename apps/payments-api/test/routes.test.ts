import assert from "node:assert/strict";
import { test } from "node:test";
import { routes } from "../src/routes.ts";

test("GET /health は200を返す", async () => {
  const response = await routes.request("/health");

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});
