/** The shop panel's open shop and section live in the Shops page URL: `/shops?shop=<id>&section=<section>`. */
export const SHOP_PANEL_SECTIONS = ['details', 'subscription', 'usage', 'activity', 'orders', 'legal'] as const;
export type ShopPanelSection = (typeof SHOP_PANEL_SECTIONS)[number];

/** Unknown or missing values fall back to Details. */
export function parseShopPanelSection(value: string | null | undefined): ShopPanelSection {
  return (SHOP_PANEL_SECTIONS as readonly string[]).includes(value ?? '') ? (value as ShopPanelSection) : 'details';
}

export function shopPanelPath(shopId: string, section: ShopPanelSection = 'details'): string {
  return `/shops?shop=${encodeURIComponent(shopId)}&section=${section}`;
}
