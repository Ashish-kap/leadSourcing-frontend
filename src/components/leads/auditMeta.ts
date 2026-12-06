import { Severity } from "@/store/api/types/audit";

// Human-readable labels for issue codes (mirrors backend rubrics/snippets).
export const ISSUE_LABELS: Record<string, string> = {
  no_website: "No website",
  site_down: "Website down",
  no_ssl: "Not secure (no HTTPS)",
  not_mobile: "Not mobile-friendly",
  slow_load: "Slow on mobile",
  poor_lcp: "Slow main content (mobile)",
  heavy_page: "Heavy page",
  poor_seo: "Weak SEO",
  poor_accessibility: "Accessibility issues",
  no_schema: "No structured data",
  no_cta: "No call-to-action",
  no_contact_method: "No contact method",
  no_online_order: "No online ordering",
  no_menu: "No menu",
  no_reservations: "No reservations",
  no_emergency_service: "No emergency service",
  no_booking: "No service/quote request",
  no_online_booking: "No online booking",
  no_insurance_info: "No insurance info",
};

export const issueLabel = (code: string) => ISSUE_LABELS[code] || code;

// Lower score = more problems = stronger prospect → deeper amethyst.
export const scoreColorClass = (score: number | null | undefined): string => {
  if (score == null) return "border-muted-foreground/40 text-muted-foreground";
  if (score < 50) return "border-brand bg-brand text-on-brand";
  if (score < 80) return "border-brand/40 bg-brand-soft text-brand";
  return "border-border bg-muted/50 text-muted-foreground";
};

export const severityClass: Record<Severity, string> = {
  high: "bg-brand-soft text-brand border border-brand/30",
  medium: "bg-surface text-brand border border-brand/25",
  low: "bg-muted text-muted-foreground border border-border",
};

export const SEVERITY_ORDER: Record<Severity, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

// Formats a metric value pulled from lead.audit.metrics for display.
export const formatMs = (ms?: number) =>
  ms == null ? "—" : `${(ms / 1000).toFixed(1)}s`;
export const formatMb = (bytes?: number) =>
  bytes == null ? "—" : `${(bytes / 1e6).toFixed(1)} MB`;
