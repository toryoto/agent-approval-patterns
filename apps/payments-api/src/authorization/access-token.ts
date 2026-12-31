// アクセストークンの署名、発行者、宛先、期限を検証する（RFC 9068）。
import {
  createLocalJWKSet,
  errors,
  type JSONWebKeySet,
  type JWTPayload,
  jwtVerify,
} from "jose";

export type AccessTokenVerifier = (
  accessToken: string,
) => Promise<JWTPayload | null>;

export interface AccessTokenVerifierOptions {
  issuer: string;
  audience: string;
  jwks: JSONWebKeySet;
}

/** 有効なトークンならペイロードを、無効なら null を返す検証関数を作る。 */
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
