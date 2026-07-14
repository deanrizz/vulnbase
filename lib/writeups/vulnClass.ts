export const VULN_CLASSES = [
  "ssrf",
  "idor",
  "xss",
  "race-condition",
  "auth-bypass",
  "ssti",
  "deserialization",
  "oauth",
] as const;

export type VulnClass = (typeof VULN_CLASSES)[number];

export const VULN_CLASS_LABELS: Record<VulnClass, string> = {
  ssrf: "SSRF",
  idor: "IDOR",
  xss: "XSS",
  "race-condition": "Race Condition",
  "auth-bypass": "Auth Bypass",
  ssti: "SSTI",
  deserialization: "Deserialization",
  oauth: "OAuth",
};

const KEYWORDS: Record<VulnClass, RegExp> = {
  ssrf: /server[- ]side request forgery|\bssrf\b/i,
  idor: /insecure direct object reference|\bidor\b/i,
  xss: /cross[- ]site scripting|\bxss\b/i,
  "race-condition": /race condition|\btoctou\b|time[- ]of[- ]check/i,
  "auth-bypass": /auth(entication)?[ -]bypass|bypass(ed)? authentication/i,
  ssti: /server[- ]side template injection|\bssti\b/i,
  deserialization: /insecure deserialization|\bdeserialization\b/i,
  oauth: /\boauth\b|openid connect|\boidc\b/i,
};

/** Best-effort keyword auto-tagging against a writeup's title + excerpt. */
export function autoTagVulnClasses(text: string): VulnClass[] {
  return VULN_CLASSES.filter((cls) => KEYWORDS[cls].test(text));
}
