const REQUIRED = [
  "schemaVersion", "licenseVersion", "licenseId", "subjectId", "issuedAt",
  "notBefore", "expiresAt", "status", "apps", "features", "issuer"
];

const STATUSES = new Set(["active", "suspended", "revoked"]);

export function validateLicense(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, errors: ["A licença deve ser um objeto."] };
  }
  for (const field of REQUIRED) {
    if (input[field] === undefined || input[field] === null || input[field] === "") {
      errors.push(`Campo obrigatório ausente: ${field}.`);
    }
  }
  if (input.schemaVersion !== "1.0") errors.push("schemaVersion não suportada.");
  if (!STATUSES.has(input.status)) errors.push("status inválido.");
  if (!Array.isArray(input.apps) || input.apps.length === 0) errors.push("apps deve conter ao menos um aplicativo.");
  if (!Array.isArray(input.features)) errors.push("features deve ser uma lista.");
  for (const field of ["issuedAt", "notBefore", "expiresAt", "graceUntil"]) {
    if (input[field] && Number.isNaN(Date.parse(input[field]))) errors.push(`${field} deve ser uma data ISO 8601.`);
  }
  if (input.notBefore && input.expiresAt && Date.parse(input.notBefore) >= Date.parse(input.expiresAt)) {
    errors.push("expiresAt deve ser posterior a notBefore.");
  }
  return { valid: errors.length === 0, errors };
}

export function normalizeLicense(input) {
  const result = validateLicense(input);
  if (!result.valid) throw new TypeError(result.errors.join(" "));
  return Object.freeze({
    ...input,
    apps: Object.freeze([...new Set(input.apps)].sort()),
    features: Object.freeze([...new Set(input.features)].sort())
  });
}
