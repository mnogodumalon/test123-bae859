// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export interface Kategorien {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategoriename?: string;
    beschreibung?: string;
    farbe?: 'rot' | 'blau' | 'gruen' | 'gelb' | 'orange' | 'lila' | 'rosa' | 'grau';
  };
}

export interface AusgabeErfassen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    betrag?: number;
    kategorie?: string; // applookup -> URL zu 'Kategorien' Record
    beschreibung?: string;
    datum?: string; // Format: YYYY-MM-DD oder ISO String
  };
}

export interface Ausgaben {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    betrag?: number;
    kategorie?: string; // applookup -> URL zu 'Kategorien' Record
    beschreibung?: string;
    zahlungsort?: string;
    zahlungsmethode?: 'bargeld' | 'kreditkarte' | 'debitkarte' | 'paypal' | 'ueberweisung' | 'sonstige';
    notizen?: string;
  };
}

export interface Budgets {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategorie?: string; // applookup -> URL zu 'Kategorien' Record
    budgetbetrag?: number;
    zeitraum_typ?: string;
    gueltig_ab?: string; // Format: YYYY-MM-DD oder ISO String
    gueltig_bis?: string; // Format: YYYY-MM-DD oder ISO String
    notizen?: string;
  };
}

export const APP_IDS = {
  KATEGORIEN: '690cae764701a533c09cd881',
  AUSGABE_ERFASSEN: '690cae7cbedbc62d9620a279',
  AUSGABEN: '690cae7a1d7a6a127cd988f9',
  BUDGETS: '690cae7b9a5861660c8e1897',
} as const;

// Helper Types for creating new records
export type CreateKategorien = Kategorien['fields'];
export type CreateAusgabeErfassen = AusgabeErfassen['fields'];
export type CreateAusgaben = Ausgaben['fields'];
export type CreateBudgets = Budgets['fields'];