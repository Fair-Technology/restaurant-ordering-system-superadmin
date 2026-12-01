import type { MenuLanguage } from '../services/api';

/**
 * Single source of truth in rs-superadmin for which languages the platform offers today, and
 * which one is the fallback/required-by-default language. Mirrors rs-backend's
 * SUPPORTED_MENU_LANGUAGES / FALLBACK_MENU_LANGUAGE (docs/specs.md, "Translation file
 * convention", and rs-storefront's src/utils/languages.ts which follows the same pattern).
 * Adding a language later means widening this list — never adding a second list.
 */
export const SUPPORTED_LANGUAGES: readonly MenuLanguage[] = ['de', 'en'];
export const FALLBACK_LANGUAGE: MenuLanguage = 'en';
export const LANGUAGE_LABELS: Record<MenuLanguage, string> = { de: 'German', en: 'English' };

export function isSupportedLanguage(value: string): value is MenuLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}
