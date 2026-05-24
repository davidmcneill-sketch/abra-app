# Abra — Claude Code Context

Dental Spanish flashcard app for clinical providers. Helps dentists, hygienists, and students communicate with Spanish-speaking patients chairside. All phrases are what a **provider says to a patient** — never peer-to-peer clinical jargon.

---

## Project Files

| File | Purpose |
|---|---|
| `dental_spanish_prompt_v15.txt` | **The app spec.** Navigation, SM-2 logic, card anatomy, JSON structure, onboarding, tutorial, UI rules. Read this first. |
| `abra_v15.json` | **The data source.** All card data lives here. Never hardcode card content in application logic. |
| `design_decisions_v1.md` | **The why document.** Architectural and pedagogical decisions with rationale. Reference when edge cases arise. |
| `dental_spanish_categories_v3.md` | Full curriculum map — 18 categories, 68 subcategories, tier structure, patient response coverage plan. |
| `categories_high_yield_introduction__1_.md` | HYI lesson content in markdown — source of truth for intro lesson cards. |
| `intraoral_exam.md` | Intraoral exam section content — next section after HYI. |
| `radiographs.json` | Radiographs section card data. |

---

## Critical Behaviors — Do Not Break These

These are the behaviors most likely to be quietly broken during refactors.

### 1. SM-2 Session Logic
Cards rated Again (1m), Hard (5m), or Good (10m) **stay in the active session** and return when their real-clock interval elapses. They must **never** leave the session or appear in home screen counts until the session ends. When all remaining session cards are waiting on short intervals, present them immediately as a wrap-up batch — never show a countdown screen, never end the session early.

### 2. Card Transition
When the user rates a card, the next card appears **instantly face-down with zero transition animation** — no slide, fade, flip, or crossfade. The 3D flip animation is used **only** when the user taps to reveal a card. This is the only animation in the study flow.

### 3. Gesture Zones
The card back is divided into two touch targets covering the full card height. **Left ~35% = Again. Right = Good.** Implement as distinct touch targets, not swipe gestures. Gesture zone Pressables must have a higher zIndex than all card content layers. No parent view may have pointerEvents set in a way that blocks child touch targets. Rating buttons remain visible at all times.

---

## Shared Card IDs

Three card IDs appear in both the intro path and library sections. **One card identity, one SM-2 record** — never create a duplicate record.

| Card ID | Appears in |
|---|---|
| `SHARED_entiende` | Intro lesson 5 and intro lesson 14 |
| `SHARED_no_se_mueva` | Intro lesson 12 and Radiographs lesson 1 |
| `SHARED_un_poco_mas` | Intro lesson 11 and Radiographs lesson 2 |

When a card ID already exists in the SM-2 queue, skip it as a new card in subsequent lessons.

---

## Card Types

**Provider cards** (`type: "provider"`)
- English on front, Spanish on back
- Standard white background
- What the provider says to the patient

**Patient-response cards** (`type: "patient_response"`, `direction: "patient"`)
- Spanish on front, English on back (reversed)
- Faint terracotta tint (~8–12% opacity over white)
- Small "What you'll hear" label in upper corner of card back
- Same SM-2 parameters as provider cards

**what_you_hear arrays** — displayed inline on eligible card backs, below the tip. Reference only — not drilled, not in SM-2 queue.

---

## JSON Structure

```
abra_v15.json
├── meta
│   ├── dataVersion (integer)
│   └── paywallEnabled (boolean — read but NEVER enforce; all content accessible)
├── intro
│   └── lessons (array of 16)
│       └── each lesson → cards array
└── library
    └── categories (array)
        └── sections (array)
            └── lessons (array)
                └── cards array
```

Lesson completion: all card IDs in that lesson seen at least once in SM-2.
Intro completion: all 16 intro lesson IDs marked complete → unlocks All Categories.

---

## Design Tokens

| Token | Value |
|---|---|
| Font | Lora (Google Fonts via CDN) |
| Primary / terracotta | `#C4623D` |
| Background | `#FAF7F2` (warm off-white) |
| Cards | White, subtle shadow, slightly rounded corners |

No transition animations between cards. No color flash on buttons. No cartoon mascots.

---

## Hard Rules

- **Card data lives in `abra_v15.json`.** Never hardcode card content in application logic.
- **paywallEnabled is always false.** Read it, never enforce it — all content is accessible.
- **Formal register throughout.** All provider phrases use *usted*. Never *tú*.
- **coming_soon: true** items show a badge and block navigation — never make them tappable.
- **All React hook calls at the top of every component** before any conditional returns.
- Terminology: use **"lesson"** in the intro path, **"section"** in the library.

---

## Navigation

Four tabs, left to right: **Review · Learn · Browse · Progress**. Review is the default on launch.

---

## Current Build State

- Data version: `abra_v15.json` (dataVersion: 1)
- Prompt version: v15
- Intro: 16 lessons, 95 cards — fully built in JSON
- Library: Radiographs section live; all other sections `coming_soon: true`
