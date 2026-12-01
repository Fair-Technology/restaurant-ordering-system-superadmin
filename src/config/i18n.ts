import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

/**
 * Minimal i18n, scoped to the legal-acceptance feature only: every other superadmin page stays in
 * plain English literals. Resources are bundled inline (no HTTP backend).
 */
export const resources = {
  en: {
    legal: {
      column: 'Legal',
      language: 'Language',
      filter: {
        label: 'Legal documents',
        all: 'All',
        open: 'Open documents',
        overdue: 'Overdue only',
      },
      doc: {
        dpa: 'Data processing agreement (DPA)',
        privacyNotice: 'Privacy notice',
        platformTerms: 'Platform terms',
      },
      badge: {
        due: 'Due {{date}}',
        open: 'Open',
        overdue: 'Overdue since {{date}}',
        overdueNoDate: 'Overdue',
      },
      state: {
        accepted: 'Accepted version {{version}} on {{date}}',
        acceptedNoDate: 'Accepted version {{version}}',
        waiting: 'Waiting, due {{date}}',
        waitingNoDate: 'Waiting for acceptance',
        overdue: 'Overdue since {{date}}',
        overdueNoDate: 'Overdue',
        neverAccepted: 'Not accepted yet',
        nothingToAccept: 'Nothing to accept yet',
        notPublished: 'Not published yet, nothing to accept',
        unavailable: 'Not available yet: the legal imprint or platform identity is incomplete',
      },
      panel: {
        title: 'Legal documents',
        overdue: '{{count}} overdue',
        due: '{{count}} due',
        upToDate: 'Up to date',
      },
    },
  },
  de: {
    legal: {
      column: 'Rechtliches',
      language: 'Sprache',
      filter: {
        label: 'Rechtsdokumente',
        all: 'Alle',
        open: 'Offene Dokumente',
        overdue: 'Nur überfällige',
      },
      doc: {
        dpa: 'Auftragsverarbeitungsvertrag (AVV)',
        privacyNotice: 'Datenschutzerklärung',
        platformTerms: 'Plattform-Nutzungsbedingungen',
      },
      badge: {
        due: 'Fällig {{date}}',
        open: 'Offen',
        overdue: 'Überfällig seit {{date}}',
        overdueNoDate: 'Überfällig',
      },
      state: {
        accepted: 'Version {{version}} akzeptiert am {{date}}',
        acceptedNoDate: 'Version {{version}} akzeptiert',
        waiting: 'Wartet auf Zustimmung, fällig {{date}}',
        waitingNoDate: 'Wartet auf Zustimmung',
        overdue: 'Überfällig seit {{date}}',
        overdueNoDate: 'Überfällig',
        neverAccepted: 'Noch nicht akzeptiert',
        nothingToAccept: 'Noch nichts zu akzeptieren',
        notPublished: 'Noch nicht veröffentlicht, nichts zu akzeptieren',
        unavailable: 'Noch nicht verfügbar: Impressum oder Plattform-Angaben sind unvollständig',
      },
      panel: {
        title: 'Rechtsdokumente',
        overdue: '{{count}} überfällig',
        due: '{{count}} fällig',
        upToDate: 'Auf dem neuesten Stand',
      },
    },
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    supportedLngs: ['en', 'de'],
    defaultNS: 'legal',
    ns: ['legal'],
    initAsync: false,
    detection: { order: ['localStorage', 'navigator'], caches: ['localStorage'] },
    interpolation: { escapeValue: false },
  });

export default i18n;
