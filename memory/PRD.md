# Abra — Dental Spanish Flashcards (Expo)

## Product Overview
Abra is a mobile-first spaced-repetition flashcard app for dental providers learning clinical Spanish phrases for patient interactions. Provider cards (English → Spanish) and patient-response cards (Spanish → English) drilled with Anki-style SM-2 scheduling.

## Architecture
- **Frontend only**: Expo SDK 54 + Expo Router (file-based routing). No backend, no MongoDB.
- **State persistence**: `@react-native-async-storage/async-storage` (browser localStorage on web).
- **Data source**: Bundled local asset `frontend/assets/data/abra_v15.json` containing 16 intro lessons + 5 library categories.
- **Font**: Lora via `@expo-google-fonts/lora`.

## Key Files
- `app/_layout.tsx` — root layout, font loading, AppContext provider, splash gating.
- `app/index.tsx` — gate redirecting to onboarding or tabs.
- `app/onboarding.tsx` — 5-step onboarding (profile + 4 explainer cards).
- `app/(tabs)/{review,learn,browse,progress}.tsx` — bottom-tab screens.
- `app/study.tsx` — study session: queue, gestures, undo, suspend, tutorial overlays.
- `src/store/sm2.ts` — SM-2 algorithm (learning steps 1m/5m/10m, ease 2.5, mature@21d).
- `src/store/storage.ts` — AsyncStorage keys + idempotent dataVersion migration.
- `src/store/AppContext.tsx` — global SM-2 records, completion state, due counts.
- `src/data/dataset.ts` — JSON loader, card index with shared-card dedup.
- `src/components/Flashcard.tsx` — 3D flip on reveal only, gesture zones (35% Again / 65% Good), patient/provider layouts, what_you_hear panel, long-press suspend.
- `src/components/RatingButtons.tsx` — Again/Hard/Good/Easy with dynamically projected intervals.

## SM-2 Behaviour
- Learning steps: Again→1m, Hard→5m, Good→10m, Easy→4d (graduates immediately).
- Good from final learning step graduates with 1 day, ease 2.5.
- Graduated review: Again resets to learning + ease −0.2; Hard ×1.2; Good ×ease; Easy ×ease×1.3 +0.15 ease.
- Mature when interval ≥ 21 days.
- Cards rated Again/Hard/Good stay in the active session and re-enter when their interval elapses (real wall clock).
- When all queue cards are waiting on short intervals, present the soonest as a wrap-up batch immediately — never countdown.

## Shared Cards
SHARED_entiende, SHARED_no_se_mueva, SHARED_un_poco_mas appear in multiple lessons. They share one SM-2 record. When entered into a new lesson where the user already has SM-2 history for that ID, the card is skipped as a "new" card but counts toward lesson completion.

## Lesson / Intro Completion
- A lesson is complete when every card ID in it has been seen at least once (firstSeenAt > 0) in SM-2.
- The intro is complete when all 16 intro lesson IDs are complete.
- Both stored in AsyncStorage. Intro completion unlocks the "All Categories" library.

## Library Sequencing
Within each non-coming-soon section, lessons unlock sequentially: lesson N+1 requires lesson N complete.

## Critical UI Behaviors
- **No transition animation between cards** — only the 3D flip animation on reveal.
- **Gesture zones**: full card height; left 35% = Again, right 65% = Good. zIndex 10, above content.
- **Long-press card** = suspend (haptic on native).
- **Undo** appears after rating; restores SM-2 record + queue snapshot.
- **Tutorial overlays** show on the very first card of Lesson 1 only (4 steps), gated by AsyncStorage flag.

## Data Versioning
On every launch, compare `meta.dataVersion` to stored value. Idempotent: read existing SM-2, transform if needed, write back, set version. First-install just stores the version.

## Color Palette
- Terracotta `#C4623D`, terracotta soft `#E9C8B9`, terracotta ink `#7A3A22`
- Background warm off-white `#FAF7F2`
- Card background pure white `#FFFFFF`; patient tint `#FBF1EC`
- Ratings: faint red/orange/green/blue for Again/Hard/Good/Easy

## Business Enhancement Idea (for v2)
Add an optional **"Pro Pack"** in-app upgrade that unlocks the full library categories ahead of completing all 16 intro lessons (paywall is already wired into JSON via `paywallEnabled` flag). Use Stripe one-time payment; keep all current free content.
