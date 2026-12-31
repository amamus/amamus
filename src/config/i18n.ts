/**
 * UI label dictionary. English ('en') — the site's single language. All
 * user-facing strings live here so components stay language-agnostic.
 * (The German dictionary that existed for the removed legal pages was
 * deleted with them; re-add a language here if the site is localized.)
 */

export type Lang = 'en';

export interface Dict {
  nav: {
    about: string;
    whatWeDo: string;
    philosophy: string;
    contact: string;
  };
  skipLink: string;
  navLabel: string;
  footer: {
    ariaLabel: string;
  };
}

export const dict: Record<Lang, Dict> = {
  en: {
    nav: {
      about: 'About',
      whatWeDo: 'What we do',
      philosophy: 'Philosophy',
      contact: 'Contact',
    },
    skipLink: 'Skip to main content',
    navLabel: 'Main',
    footer: {
      ariaLabel: 'Footer',
    },
  },
};

/** Resolve a dotted key like 'nav.about' for `lang`. Throws on unknown keys. */
export function t(lang: Lang, key: string): string {
  const value = key
    .split('.')
    .reduce<unknown>((acc, part) => (acc as Record<string, unknown> | undefined)?.[part], dict[lang]);
  if (typeof value !== 'string') {
    throw new Error(`Missing i18n key "${key}" for lang "${lang}"`);
  }
  return value;
}
