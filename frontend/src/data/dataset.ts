import raw from '../../assets/data/abra_v15.json';
import { CardIndexEntry, CustomCard, Dataset, Lesson, RawCard } from './types';

const dataset = raw as unknown as Dataset;

// Annotate intro lessons
dataset.intro.lessons.forEach((l) => {
  l.parentId = 'intro';
  l.parentLabel = 'Intro';
});

// Annotate library lessons
dataset.library.categories.forEach((cat) => {
  cat.sections.forEach((sec) => {
    sec.lessons.forEach((l) => {
      l.parentId = sec.id;
      l.parentLabel = sec.title;
    });
  });
});

export function getDataset(): Dataset {
  return dataset;
}

// Build a flat index of all unique cards by id with occurrence info.
let _cardIndex: Map<string, CardIndexEntry> | null = null;
let _customCardIndex: Map<string, CardIndexEntry> = new Map();

export function setCustomCards(cards: CustomCard[]) {
  _customCardIndex = new Map();
  cards.forEach((c) => {
    const rawCard: RawCard = {
      id: c.id,
      type: 'provider',
      english: c.english,
      spanish: c.spanish,
      pronunciation: c.pronunciation,
      tip: c.tip,
      what_you_hear: null,
    };
    _customCardIndex.set(c.id, {
      card: rawCard,
      occurrences: [{ lessonId: 'custom', lessonTitle: 'My Cards', parentLabel: 'My Cards' }],
    });
  });
}

export function getCardIndex(): Map<string, CardIndexEntry> {
  if (!_cardIndex) {
    const map = new Map<string, CardIndexEntry>();

    const addLesson = (lesson: Lesson) => {
      lesson.cards.forEach((c) => {
        const occ = {
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          parentLabel: lesson.parentLabel || '',
        };
        const ex = map.get(c.id);
        if (ex) {
          ex.occurrences.push(occ);
        } else {
          map.set(c.id, { card: c, occurrences: [occ] });
        }
      });
    };

    dataset.intro.lessons.forEach(addLesson);
    dataset.library.categories.forEach((cat) =>
      cat.sections.forEach((sec) => sec.lessons.forEach(addLesson))
    );

    _cardIndex = map;
  }

  if (_customCardIndex.size === 0) return _cardIndex;
  const merged = new Map(_cardIndex);
  _customCardIndex.forEach((v, k) => merged.set(k, v));
  return merged;
}

export function getAllLessons(): Lesson[] {
  const out: Lesson[] = [];
  dataset.intro.lessons.forEach((l) => out.push(l));
  dataset.library.categories.forEach((cat) =>
    cat.sections.forEach((sec) => sec.lessons.forEach((l) => out.push(l)))
  );
  return out;
}

export function getLessonById(id: string): Lesson | undefined {
  return getAllLessons().find((l) => l.id === id);
}

export function getCardById(id: string): RawCard | undefined {
  return getCardIndex().get(id)?.card;
}
