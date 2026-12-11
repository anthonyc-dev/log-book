export function sanitizeString(str: string): string {
  if (typeof str !== 'string') return '';
  return str
    .replace(/[<>'"]/g, '')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .substring(0, 10000);
}

export function containsSensitiveContent(body: Record<string, unknown>): boolean {
  const SENSITIVE_PATTERNS = [
    /(\$\{|\$\()/,
    /require\s*\(/,
    /import\s+.*\s+from\s+['\"]/,
    /eval\s*\(/,
    /exec\s*\(/,
  ];

  const checkValue = (value: unknown): boolean => {
    if (typeof value === 'string') {
      return SENSITIVE_PATTERNS.some(pattern => pattern.test(value));
    }
    if (typeof value === 'object' && value !== null) {
      return Object.values(value).some(checkValue);
    }
    return false;
  };
  return checkValue(body);
}

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escape any value before interpolating it into server-built HTML. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/** Strict YYYY-MM-DD check for dates coming from query strings or request bodies. */
export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value));
}

/** Returns an error message when a startDate/endDate pair is present but malformed. */
export function invalidDateRange(start: string | null, end: string | null): string | null {
  if (!start && !end) return null;
  return isIsoDate(start) && isIsoDate(end) ? null : "startDate and endDate must be YYYY-MM-DD";
}
