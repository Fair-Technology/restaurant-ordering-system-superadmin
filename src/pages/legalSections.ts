export type LegalSectionKey = 'identity' | 'terms' | 'data';

export interface LegalSection {
  key: LegalSectionKey;
  title: string;
  group: string;
}

export const LEGAL_SECTIONS: LegalSection[] = [
  { key: 'identity', title: 'Operator details', group: 'Your company' },
  { key: 'terms', title: 'Platform terms', group: 'For restaurants' },
  { key: 'data', title: 'Data processing agreement (DPA)', group: 'For restaurants' },
];

export function parseSection(raw: string | null): LegalSectionKey {
  return LEGAL_SECTIONS.find((s) => s.key === raw)?.key ?? 'identity';
}
