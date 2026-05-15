# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Abra** is a React Native/Expo mobile learning application for medical Spanish (provider-patient communication). It uses spaced repetition (SM-2 algorithm) for flashcard-based learning across medical terminology lessons.

## Quick Start Commands

### Development
- `yarn start` — Start Expo development server (web/iOS/Android)
- `yarn web` — Launch web build
- `yarn ios` — Launch iOS simulator
- `yarn android` — Launch Android emulator
- `yarn lint` — Run ESLint (Expo config)

### Project Setup
- `yarn install` — Install dependencies
- `yarn reset-project` — Reset to blank state (moves existing app to app-example/, creates fresh app/)

## Architecture Overview

### Core Structure
The app follows Expo Router's file-based routing system with a modular organization:

```
app/                    # Expo Router routes (file-based routing, auto-generates navigation)
├── _layout.tsx        # Root layout (font loading, splash screen, AppProvider)
├── (tabs)/            # Tab-based screens (bottom navigation)
│   ├── review.tsx     # Review cards due today
│   ├── learn.tsx      # Lesson selection and progress
│   ├── browse.tsx     # Category/section/lesson browsing
│   └── progress.tsx   # Statistics and user progress
├── study.tsx          # Main flashcard study session (learn or review mode)
├── section/[id].tsx   # Dynamic section detail page
├── onboarding.tsx     # Profile selection flow
└── index.tsx          # Redirect to tabs or onboarding

src/
├── store/             # State management and persistence
│   ├── AppContext.tsx # Global app state via React Context (records, lessons, progress)
│   ├── sm2.ts         # SM-2 spaced repetition algorithm implementation
│   └── storage.ts     # AsyncStorage wrapper (persistent user data)
├── components/        # Reusable React Native components
│   ├── Flashcard.tsx  # Animated flip card with tap-to-reveal
│   └── RatingButtons.tsx  # Rating buttons (Again/Hard/Good/Easy)
├── data/              # Content and type definitions
│   ├── dataset.ts     # JSON dataset loading, card/lesson indexing
│   └── types.ts       # TypeScript interfaces for cards, lessons, categories
└── theme.ts           # Design tokens (colors, fonts, spacing, radius)
```

### State Management

**AppContext** (`src/store/AppContext.tsx`) is the central state hub:
- **Persisted State**: SM-2 records, lesson completion, onboarding/tutorial flags, profile type, streak data
- **Derived Counts**: reviewsDue, reviewsDueTomorrow, progressTotals (unseen/learning/review/mature/suspended)
- **Key Methods**:
  - `rateCard(cardId, rating)` — Apply SM-2 rating and update AsyncStorage
  - `markLessonCompleteIfDone(lessonId)` — Mark lesson complete when all cards are seen
  - `reloadFromStorage()` — Refresh app state from AsyncStorage (read-only, no mutations)
  - `toggleSuspend(cardId)` — Suspend/unsuspend a card

All state persists via AsyncStorage using prefixed keys (e.g., `abra:sm2`, `abra:lessonComplete`).

### Spaced Repetition (SM-2)

**SM2Algorithm** (`src/store/sm2.ts`) implements Anki-style spacing:
- **Learning Queue**: 3 steps (1m, 5m, 10m) — Again/Hard/Good/Easy ratings
- **Graduation**: Good on final step → 1 day; Easy → 4 days
- **Graduated Review**: Interval multiplied by ease factor; decrements on Again
- **Mature**: Cards with interval ≥ 21 days
- **Ease Factor**: Starts at 2.5; adjusts by ±0.15/±0.2 per rating

Key types:
- `SM2Record` — Card state (status, interval, ease, lapses, reps, dueAt, firstSeenAt)
- `Rating` — 'again' | 'hard' | 'good' | 'easy'

### Content Structure

**Dataset** (`src/data/dataset.ts`, `assets/data/abra_v15.json`):
- **Intro**: 16 high-yield lessons (always available)
- **Library**: Categories → Sections → Lessons (may be locked or coming-soon)
- **Cards**: English/Spanish translations with optional pronunciation, tips, and listening examples
- Card types: `provider` (you say) | `patient` (patient says) | `patient_response` (interactive listening)

`getCardIndex()` builds a memoized flat Map for O(1) card/occurrence lookup across all lessons.

### Study Session Flow

**StudyScreen** (`app/study.tsx`, 584 lines) orchestrates learning/review:

1. **Queue Building** (initial render):
   - **Learn mode**: Only new (unseen) cards or due cards from target lesson
   - **Review mode**: All due cards from the entire index
   - **onlyNew param**: Skip already-seen cards (new card badge flow)

2. **Card Polling**: 1-second poll checks for cards becoming available after learning delays (1m, 5m, 10m)

3. **Rating Flow**:
   - Tap to flip card → reveal answer
   - Left zone (35% width) = Again; Right zone = Good
   - Applies SM-2 rating → updates AsyncStorage → re-polls queue

4. **Tutorial Overlay**: First learn session shows highlighted zones for rating

5. **Session Completion**: Routes back to tabs; lesson marked complete if all cards seen

### Design System

**theme.ts** exports:
- **colors**: Terracotta branding, neutral inks, rating-specific colors (again=red, hard=orange, good=green, easy=blue)
- **fonts**: Lora (regular, italic, medium, semibold, bold) via expo-google-fonts
- **spacing**: xs(4) → xxl(48) scale
- **radius**: sm(6) → xl(24) for borders

Flashcard uses these for:
- Patient cards: faint terracotta tint
- Provider cards: white background
- Front: English/Spanish with "Tap to reveal" hint
- Back: Answer + optional pronunciation, tips, "What you'll hear" examples

### Navigation

- **Expo Router** with typed route params and dynamic segments
- **Bottom Tabs** (review, learn, browse, progress) via expo-router/tabs
- **Modal Routes**: Onboarding, study, section detail use Stack navigation
- **Deep Linking**: Configured via app.json (expo-router plugin)

### TypeScript & Linting

- **TypeScript 5.9**: Strict mode enabled; path alias `@/*` maps to root
- **ESLint**: Expo config; no custom rules
- **Linting**: `yarn lint` (read-only, no --fix)

### Key Dependencies

- **Expo Router 6.0+**: File-based routing, deep linking, type-safe routes
- **React Native 0.81+**: Cross-platform components
- **React Native Reanimated 4.1+**: GPU-accelerated animations (flip card)
- **Async Storage 2.2**: Device persistent storage (records, progress, streak)
- **React Navigation 7+**: Native stack and bottom tab navigation

### Persistence Strategy

All persistent data keys are namespaced under `abra:*`:
- `abra:sm2` — All SM2Record objects (stringified)
- `abra:lessonComplete` — Map of lesson IDs to boolean
- `abra:introComplete`, `abra:onboardingComplete`, `abra:tutorialComplete` — Boolean flags
- `abra:profileType` — User profile ('dentist' | 'student')
- `abra:streak` — Consecutive days and cards studied today
- `abra:dataVersion` — Tracks dataset schema changes for migrations

Data is loaded on app start via `AppProvider` useEffect, then synced on every mutation.

### Common Patterns

1. **Context Hooks**: All screens use `useApp()` to access global state and mutations
2. **Lesson Iteration**: Use `getDataset()`, then iterate intro/library categories/sections/lessons
3. **Card Availability**: Check `records[cardId]?.dueAt <= Date.now()` to determine if due
4. **Lesson Completion**: Scan all lesson cards for SM2 records; set completion flag when all are seen
5. **Memoization**: useMemo for derived counts and card indices; useRef for latest state access in callbacks (avoid stale closures)
6. **Animation**: Reanimated's `useSharedValue`, `useAnimatedStyle`, `interpolate` for card flip and UI transitions

## Important Notes

- **No Backend**: All data is JSON (bundled in assets), no API or sync
- **No Tests**: No test runner configured; consider adding Jest/Detox if needed
- **Mobile-First**: Designed for iOS/Android; web support via Expo Web (Metro bundler)
- **Streak Logic**: Resets daily by UTC date string (YYYY-MM-DD); cards studied today count increments on any rating
- **New Cards in Completed Lessons**: When dataset.json gains new cards in a lesson marked complete, `introHasNewCards` flag triggers a badge; user can study only new cards via `onlyNew` mode
