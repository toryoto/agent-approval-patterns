// アクセストークンの署名、発行者、宛先、期限を検証する（RFC 9068）。
import {
  createLocalJWKSet,
  errors,
  type JSONWebKeySet,
  type JWTPayload,
  jwtVerify,
} from "jose";

/**
 * アクセストークンを検証する。
 *
 * @returns 有効ならペイロード、無効なら null
 */
export type AccessTokenVerifier = (
  accessToken: string,
) => Promise<JWTPayload | null>;

export interface AccessTokenVerifierOptions {
  issuer: string;
  audience: string;
  jwks: JSONWebKeySet;
}

/**
 * 署名、発行者、宛先、期限を検証する関数を作る。
 *
 * @returns 検証関数。scope は検証しないため、呼び出し側で確かめる
 */
export function createAccessTokenVerifier({
  issuer,
  audience,
  jwks,
}: AccessTokenVerifierOptions): AccessTokenVerifier {
  const keySet = createLocalJWKSet(jwks);

  return async (accessToken) => {
    try {
      const { payload } = await jwtVerify(accessToken, keySet, {
        issuer,
        audience,
        algorithms: ["ES256"],
        typ: "at+jwt",
        requiredClaims: ["exp"],
      });
      return payload;
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return null;
      }
      throw error;
    }
  };
}
