import { authorize as authorizeLicense } from "./policy.mjs";

export const Roles = Object.freeze({
  OWNER: "owner",
  INSTITUTION_ADMIN: "institution_admin",
  CAMPUS_MANAGER: "campus_manager",
  TEACHER: "teacher",
  STUDENT: "student",
  AUDITOR: "auditor"
});

const ROLE_CAPABILITIES = Object.freeze({
  [Roles.OWNER]: ["*"],
  [Roles.INSTITUTION_ADMIN]: [
    "institution.read", "campus.read", "group.manage", "user.manage",
    "entitlement.manage", "audit.read"
  ],
  [Roles.CAMPUS_MANAGER]: [
    "campus.read", "group.manage", "user.manage", "entitlement.read", "audit.read"
  ],
  [Roles.TEACHER]: [
    "app.launch", "lesson.author", "lesson.publish", "course.manage", "report.own_courses"
  ],
  [Roles.STUDENT]: ["app.launch", "lesson.read", "annotation.own"],
  [Roles.AUDITOR]: ["audit.read", "report.read"]
});

export function roleAllows(role, capability) {
  const allowed = ROLE_CAPABILITIES[role] || [];
  return allowed.includes("*") || allowed.includes(capability);
}

export function scopeContains(grantScope, context) {
  if (!grantScope || grantScope.type === "global") return true;
  if (grantScope.type === "institution") return grantScope.id === context.institutionId;
  if (grantScope.type === "campus") return grantScope.id === context.campusId;
  if (grantScope.type === "group") return (context.groupIds || []).includes(grantScope.id);
  if (grantScope.type === "user") return grantScope.id === context.userId;
  if (grantScope.type === "course") return grantScope.id === context.courseId;
  return false;
}

export function evaluateAccess({
  actor,
  capability,
  app,
  feature,
  context = {},
  licenses = [],
  entitlements = [],
  now = new Date(),
  mode = "enforce"
}) {
  if (!actor || actor.status !== "active") return decision(false, "actor_inactive", mode);

  // O proprietário é uma identidade explicitamente cadastrada e auditada; não é um atalho oculto.
  if (actor.roles?.includes(Roles.OWNER)) {
    return decision(true, "owner_global_access", mode, { matchedRole: Roles.OWNER });
  }

  const matchingRole = (actor.roles || []).find((role) => roleAllows(role, capability));
  if (!matchingRole) return decision(false, "role_not_allowed", mode);

  const matchingEntitlement = entitlements.find((item) =>
    item.status === "active" &&
    (item.app === app || item.app === "*") &&
    (!feature || item.features?.includes("*") || item.features?.includes(feature)) &&
    scopeContains(item.scope, { ...context, userId: actor.id })
  );
  if (!matchingEntitlement) return decision(false, "entitlement_not_found", mode, { matchedRole: matchingRole });

  const license = licenses.find((item) => item.licenseId === matchingEntitlement.licenseId);
  if (!license) return decision(false, "license_not_found", mode, { matchedRole: matchingRole });
  const licenseDecision = authorizeLicense({ license, app, feature, now });
  if (!licenseDecision.allowed) {
    return decision(false, licenseDecision.reason, mode, { matchedRole: matchingRole, licenseId: license.licenseId });
  }

  return decision(true, licenseDecision.reason, mode, {
    matchedRole: matchingRole,
    licenseId: license.licenseId,
    entitlementId: matchingEntitlement.id
  });
}

function decision(allowed, reason, mode, evidence = {}) {
  return {
    allowed: mode === "observe" ? true : allowed,
    wouldAllow: allowed,
    reason,
    mode,
    evidence
  };
}
