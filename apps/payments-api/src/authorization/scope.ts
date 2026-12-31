import type { JWTPayload } from "jose";

/**
 * トークンに、必要な権限が含まれるかを返す。
 *
 * @param accessTokenPayload - 検証済みのアクセストークンのペイロード
 */
export function hasScope(
  accessTokenPayload: JWTPayload,
  requiredScope: string,
): boolean {
  const { scope } = accessTokenPayload;
  return typeof scope === "string" && scope.split(" ").includes(requiredScope);
}
