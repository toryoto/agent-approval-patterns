// manifest を読み込み、HTTPメソッドとパスから操作の扱いを決める。
import { parse } from "yaml";
import { z } from "zod";

const approvalRuleSchema = z
  .strictObject({
    show: z.array(z.string()).min(1),
    bind: z.array(z.string()).min(1),
    single_use: z.literal(true),
    expires_in: z.int().positive(),
  })
  .refine(({ show, bind }) => bind.every((field) => show.includes(field)), {
    error: "bind の項目は、本人が確認できるように show にも必要である",
  });

const actionSchema = z
  .strictObject({
    default: z.enum(["allow", "ask", "deny"]),
    methods: z.record(
      z.string(),
      z.strictObject({
        request: z.string().regex(/^(GET|POST|PUT|PATCH|DELETE) \/\S*$/),
        approval: approvalRuleSchema.optional(),
      }),
    ),
  })
  .refine(
    (action) =>
      action.default !== "ask" ||
      Object.values(action.methods).every(({ approval }) => approval),
    { error: "ask の操作には approval が必要である" },
  );

const manifestSchema = z.strictObject({
  version: z.literal(1),
  default: z.literal("deny"),
  actions: z.record(z.string(), actionSchema),
});

export type ApprovalRule = z.infer<typeof approvalRuleSchema>;

/** manifest に定義された操作。request は「POST /payments」の形式で表す。 */
export type Operation =
  | { name: string; request: string; decision: "allow" | "deny" }
  | { name: string; request: string; decision: "ask"; approval: ApprovalRule };

/** manifest に基づいて、操作の扱い（allow、ask、deny）を答える。 */
export class Policy {
  readonly #operations: ReadonlyMap<string, Operation>;

  /**
   * @param manifestYaml - manifest の YAML 文字列
   * @throws manifest の形式に誤りがある場合
   */
  constructor(manifestYaml: string) {
    const manifest = manifestSchema.parse(parse(manifestYaml));
    const operations = new Map<string, Operation>();

    for (const action of Object.values(manifest.actions)) {
      for (const [name, method] of Object.entries(action.methods)) {
        if (operations.has(method.request)) {
          throw new Error(
            `request は重複しない想定だが、${method.request} が複数ある`,
          );
        }
        operations.set(method.request, buildOperation(name, action, method));
      }
    }
    this.#operations = operations;
  }

  /**
   * メソッドとパスが完全に一致する操作を探す。
   *
   * @param path - クエリ文字列を含まないパス
   * @returns 操作の扱い。定義がなければ undefined を返すため、呼び出し側で拒否する
   */
  findOperation(httpMethod: string, path: string): Operation | undefined {
    return this.#operations.get(`${httpMethod} ${path}`);
  }
}

type Action = z.infer<typeof actionSchema>;

/** manifest の定義から操作を組み立てる。ask なのに approval がなければ例外にする。 */
function buildOperation(
  name: string,
  { default: decision }: Action,
  { request, approval }: Action["methods"][string],
): Operation {
  if (decision !== "ask") {
    return { name, request, decision };
  }
  if (!approval) {
    throw new Error(`ask の操作には approval が必要だが、${name} にはない`);
  }
  return { name, request, decision, approval };
}
