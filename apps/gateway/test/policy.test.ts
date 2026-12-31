import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Policy } from "../src/policy.ts";

const MANIFEST = readFileSync(
  new URL("../manifest.yaml", import.meta.url),
  "utf8",
);

test("manifest の定義どおりに、操作の扱いを決める", () => {
  const policy = new Policy(MANIFEST);

  assert.equal(policy.findOperation("GET", "/balance")?.decision, "allow");
  assert.equal(policy.findOperation("POST", "/payments")?.decision, "ask");
});

for (const [method, path] of [
  ["POST", "/payees"],
  ["DELETE", "/payments"],
  ["POST", "/payments/"],
  ["POST", "/PAYMENTS"],
] as const) {
  test(`定義のない ${method} ${path} には undefined を返す`, () => {
    assert.equal(new Policy(MANIFEST).findOperation(method, path), undefined);
  });
}

const INVALID_MANIFESTS: Record<string, [string | RegExp, string]> = {
  "default が deny でない": ["default: deny", "default: allow"],
  定義にない項目がある: ["version: 1", "version: 1\nunknown: true"],
  扱いの名前に誤りがある: ["default: ask", "default: aks"],
  "ask なのに approval がない": [/ {8}approval:[\s\S]*$/, ""],
  "bind の項目が show にない": [
    "show: [creditorName, creditorAccount, instructedAmount]",
    "show: [creditorName]",
  ],
  "single_use が true でない": ["single_use: true", "single_use: false"],
  "request が重複している": [
    "request: GET /balance",
    "request: POST /payments",
  ],
};

for (const [name, [search, replacement]] of Object.entries(INVALID_MANIFESTS)) {
  test(`${name} manifest は読み込まない`, () => {
    const invalidManifest = MANIFEST.replace(search, replacement);

    assert.notEqual(invalidManifest, MANIFEST);
    assert.throws(() => new Policy(invalidManifest));
  });
}
