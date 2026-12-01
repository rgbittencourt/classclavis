import { createPrivateKey, createPublicKey, sign, verify } from "node:crypto";

function encode(value) {
  return Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");
}

function decode(value) {
  return Buffer.from(value, "base64url").toString("utf8");
}

export function signGrant(payload, privateKeyPem, { keyId } = {}) {
  const header = { alg: "EdDSA", typ: "CLASS-CLAVIS", v: 1, ...(keyId ? { kid: keyId } : {}) };
  const body = { ...payload };
  const message = `${encode(header)}.${encode(body)}`;
  const signature = sign(null, Buffer.from(message), createPrivateKey(privateKeyPem));
  return `${message}.${signature.toString("base64url")}`;
}

export function verifyGrant(token, publicKeyPem, { now = new Date() } = {}) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return { valid: false, reason: "malformed" };
    const message = `${parts[0]}.${parts[1]}`;
    const ok = verify(null, Buffer.from(message), createPublicKey(publicKeyPem), Buffer.from(parts[2], "base64url"));
    if (!ok) return { valid: false, reason: "invalid_signature" };
    const header = JSON.parse(decode(parts[0]));
    const payload = JSON.parse(decode(parts[1]));
    if (header.alg !== "EdDSA" || header.typ !== "CLASS-CLAVIS") return { valid: false, reason: "invalid_header" };
    const instant = (now instanceof Date ? now : new Date(now)).getTime();
    if (payload.nbf && instant < Date.parse(payload.nbf)) return { valid: false, reason: "not_yet_valid" };
    if (payload.exp && instant > Date.parse(payload.exp)) return { valid: false, reason: "expired" };
    return { valid: true, header, payload };
  } catch {
    return { valid: false, reason: "malformed" };
  }
}
