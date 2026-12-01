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
        overdueShort: 'Overdue {{date}}',
      },
      state: {
        accepted: 'Accepted version {{version}} on {{date}}',
        acceptedNoDate: 'Accepted version {{version}}',
        waiting: 'Waiting, due {{date}}',
        waitingNoDate: 'Waiting for acceptance',
        overdue: 'Overdue since {{date}}',
        overdueNoDate: 'Overdue',
        overdueWithDays_one: 'Overdue since {{date}} - {{count}} day',
        overdueWithDays_other: 'Overdue since {{date}} - {{count}} days',
        graceWarning: 'The shop is taken offline on {{date}} if not accepted.',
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
      publish: {
        takedownNote: 'A running restaurant that has not accepted by {{date}} is taken offline, and its owner is emailed before and when that happens.',
        takedownNoteNoDate: 'A running restaurant that has not accepted is taken offline, and its owner is emailed before and when that happens.',
        noRunningShopsAffected: 'A live restaurant is never taken offline by this.',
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
        overdueShort: 'Überfällig {{date}}',
      },
      state: {
        accepted: 'Version {{version}} akzeptiert am {{date}}',
        acceptedNoDate: 'Version {{version}} akzeptiert',
        waiting: 'Wartet auf Zustimmung, fällig {{date}}',
        waitingNoDate: 'Wartet auf Zustimmung',
        overdue: 'Überfällig seit {{date}}',
        overdueNoDate: 'Überfällig',
        overdueWithDays_one: 'Überfällig seit {{date}} - {{count}} Tag',
        overdueWithDays_other: 'Überfällig seit {{date}} - {{count}} Tage',
        graceWarning: 'Der Shop wird am {{date}} offline geschaltet, wenn nicht zugestimmt wird.',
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
      publish: {
        takedownNote: 'Ein laufendes Restaurant, das bis zum {{date}} nicht zugestimmt hat, wird offline geschaltet. Der Inhaber wird davor und dabei per E-Mail informiert.',
        takedownNoteNoDate: 'Ein laufendes Restaurant, das nicht zugestimmt hat, wird offline geschaltet. Der Inhaber wird davor und dabei per E-Mail informiert.',
        noRunningShopsAffected: 'Ein laufendes Restaurant wird dadurch nie offline geschaltet.',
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
