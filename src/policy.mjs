import { validateLicense } from "./license-contract.mjs";

export function authorize({ license, app, feature, now = new Date() }) {
  const validation = validateLicense(license);
  if (!validation.valid) return deny("invalid_license", validation.errors);
  if (license.status !== "active") return deny(`license_${license.status}`);
  const instant = now instanceof Date ? now.getTime() : Date.parse(now);
  if (Number.isNaN(instant)) return deny("invalid_clock");
  if (instant < Date.parse(license.notBefore)) return deny("not_yet_valid");
  const expires = Date.parse(license.expiresAt);
  const grace = license.graceUntil ? Date.parse(license.graceUntil) : expires;
  if (instant > grace) return deny("expired");
  if (!license.apps.includes(app) && !license.apps.includes("*")) return deny("app_not_allowed");
  if (feature && !license.features.includes(feature) && !license.features.includes("*")) {
    return deny("feature_not_allowed");
  }
  return {
    allowed: true,
    reason: instant > expires ? "grace_period" : "authorized",
    licenseId: license.licenseId,
    subjectId: license.subjectId
  };
}

function deny(reason, details = []) {
  return { allowed: false, reason, details };
}
