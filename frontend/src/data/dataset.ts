import raw from '../../assets/data/abra_v15.json';
import { CardIndexEntry, Dataset, Lesson, RawCard } from './types';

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
export function getCardIndex(): Map<string, CardIndexEntry> {
  if (_cardIndex) return _cardIndex;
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
  return map;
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
