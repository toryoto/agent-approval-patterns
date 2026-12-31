import type { JWTPayload } from "jose";

/** トークンの scope（空白区切り）に、必要な権限が含まれるかを返す。 */
export function hasScope(
  accessTokenPayload: JWTPayload,
  requiredScope: string,
): boolean {
  const { scope } = accessTokenPayload;
  return typeof scope === "string" && scope.split(" ").includes(requiredScope);
}
