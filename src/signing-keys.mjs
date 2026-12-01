import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync } from "node:crypto";

export function signingKeyFromEnvironment(value = process.env.CLASSCLAVIS_SIGNING_KEY_B64) {
  if (!value) return null;
  return Buffer.from(value, "base64").toString("utf8");
}

export function createSigningMaterial(privateKeyPem) {
  const privateKey = privateKeyPem
    ? createPrivateKey(privateKeyPem)
    : generateKeyPairSync("ed25519").privateKey;
  if (privateKey.asymmetricKeyType !== "ed25519") throw new Error("signing_key_must_be_ed25519");
  const publicKey = createPublicKey(privateKey);
  const publicDer = publicKey.export({ type: "spki", format: "der" });
  const keyId = createHash("sha256").update(publicDer).digest("base64url").slice(0, 16);
  return {
    mode: privateKeyPem ? "configured" : "ephemeral",
    keyId,
    privateKeyPem: privateKey.export({ type: "pkcs8", format: "pem" }),
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }),
    publicJwk: { ...publicKey.export({ format: "jwk" }), use: "sig", alg: "EdDSA", kid: keyId }
  };
}
