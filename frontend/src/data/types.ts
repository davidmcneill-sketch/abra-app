export type CardType = 'provider' | 'patient' | 'patient_response';

export interface WhatYouHearItem {
  spanish: string;
  english: string;
}

export interface RawCard {
  id: string;
  type: CardType;
  english: string;
  spanish: string;
  pronunciation: string;
  tip: string;
  what_you_hear: WhatYouHearItem[] | null;
  examples?: WhatYouHearItem[] | null;
}

export interface Lesson {
  id: string;
  number: number;
  title: string;
  type: CardType;
  description: string;
  free: boolean;
  cards: RawCard[];
  // Computed:
  parentId?: string; // intro | section_id
  parentLabel?: string; // "Intro" or section title
}

export interface Section {
  id: string;
  title: string;
  description: string;
  free: boolean;
  coming_soon: boolean;
  lessons: Lesson[];
}

export interface Category {
  id: string;
  title: string;
  description: string;
  free: boolean;
  coming_soon: boolean;
  sections: Section[];
}

export interface Dataset {
  meta: { dataVersion: number; paywallEnabled: boolean };
  intro: { lessons: Lesson[] };
  library: { categories: Category[] };
}

// A flattened lookup entry for any card across intro+library.
export interface CardIndexEntry {
  card: RawCard;
  // List of all (lessonId, parentId) the card appears in.
  occurrences: { lessonId: string; lessonTitle: string; parentLabel: string }[];
}

export interface CustomCard {
  id: string;
  english: string;
  spanish: string;
  pronunciation: string;
  tip: string;
  createdAt: number;
}
