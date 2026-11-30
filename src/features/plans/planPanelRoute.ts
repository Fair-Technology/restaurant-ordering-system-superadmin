/** The plan panel's open plan and section live in the Plans page URL: `/plans?plan=<id>&section=<section>`. */
export const PLAN_PANEL_SECTIONS = ['details', 'pricing'] as const;
export type PlanPanelSection = (typeof PLAN_PANEL_SECTIONS)[number];

/** Unknown or missing values fall back to Details. */
export function parsePlanPanelSection(value: string | null | undefined): PlanPanelSection {
  return (PLAN_PANEL_SECTIONS as readonly string[]).includes(value ?? '') ? (value as PlanPanelSection) : 'details';
}

export function planPanelPath(planId: string, section: PlanPanelSection = 'details'): string {
  return `/plans?plan=${encodeURIComponent(planId)}&section=${section}`;
}
