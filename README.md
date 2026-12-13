# Drawlab

Adaptive drawing trainers. Practice fundamentals with scored freehand drills; difficulty adjusts from your best attempt.

**Live site:** [https://willmarl.github.io/drawlab/](https://willmarl.github.io/drawlab/)

## Exercises

Drills follow [drawabox](https://drawabox.com/) Lesson 1, in its order.

| # | Section | Exercise | Link |
| --- | --- | --- | --- |
| 01 | Lines | Superimposed lines | [/#superimposed-lines](https://willmarl.github.io/drawlab/#superimposed-lines) |
| 02 | Lines | Ghosted lines | [/#line](https://willmarl.github.io/drawlab/#line) |
| 03 | Lines | Ghosted planes | [/#uneven-square](https://willmarl.github.io/drawlab/#uneven-square) |
| 04 | Lines | Ghosted planes + diagonals | [/#crossed-square](https://willmarl.github.io/drawlab/#crossed-square) |
| 05 | Ellipses | Tables of ellipses | [/#tables-of-ellipses](https://willmarl.github.io/drawlab/#tables-of-ellipses) |
| 06 | Ellipses | Ellipse in a box (warmup) | [/#ellipse](https://willmarl.github.io/drawlab/#ellipse) |
| 07 | Ellipses | Ellipses in planes | [/#perspective-ellipse](https://willmarl.github.io/drawlab/#perspective-ellipse) |
| 08 | Ellipses | Funnels | [/#funnels](https://willmarl.github.io/drawlab/#funnels) |
| 09 | Boxes | Plotted perspective | [/#plotted-perspective](https://willmarl.github.io/drawlab/#plotted-perspective) |
| 10 | Boxes | Rough perspective | [/#rough-perspective](https://willmarl.github.io/drawlab/#rough-perspective) |

Not drilled (no fixed target to score): rotated boxes, organic perspective, and Lesson 2 onward.

## Features

- Sidebar exercise switcher (hash deep-links)
- Best-of-N attempts on the same dots; score adapts difficulty
- Animated example per drill, and a finished-result icon in the list
- **Placement test**: two one-attempt rounds per drill with big Elo jumps, so every drill starts near your level (about 5 minutes)
- **Daily practice**: pick 5–30 minutes; the planner gives each drill about 2.5 minutes and chooses which ones, Anki-style. A drill comes back 1, 2, 4… up to 14 days later each time a day's practice holds or raises its Elo, and tomorrow if it drops. Never-practised and struggling drills come first. Every finished round is logged, free practice included.
- **Tablet comforts**: rotate the pad view (canvas buttons, sidebar slider, or Krita's <kbd>4</kbd> / <kbd>6</kbd> / <kbd>5</kbd>), mirror it (<kbd>M</kbd>), pressure-width strokes, pen-only input as palm rejection, and <kbd>N</kbd> for a new target. Rotation turns the view, not the target, so scoring is unchanged; your strokes are mapped back before scoring.
- **Progress charts**: Elo and best score per round for each drill, practice minutes per day, and a table of every drill, filtered to 7 days, 30 days or all time
- **Attempt collage and replays**: the best attempt of every round is saved (up to 300 per drill, in IndexedDB); browse them as a grid of thumbnails and play any one back at the speed you drew it, with the ideal answer on top if you want
- **Progress file**: export everything to a JSON file and import it on another browser or device (no accounts), saved attempts included
- Light / dark / system theme
- Frontend only — progress in `localStorage`

## Adding a drill

Each drill is one `DrillDefinition` (`src/drill/types.ts`): how to spawn a target, accept and score strokes, and draw the target and guide. The shared trainer (`useDrillTrainer`) handles rounds, Elo, smudge rejection and storage; `DrillCanvas` handles input, sizing and the HUD. It also gives `demoStroke`, a perfect stroke for each step: the "Watch an example" dialog (shown automatically the first time an exercise opens) replays those strokes, and the exercise list draws them finished as the exercise's icon. Register it in `src/exercises/registry.ts`, optionally with an icon seed that gives a readable target, and add its id to `ExerciseId`.

## Local development

```bash
pnpm install
pnpm dev
```

```bash
pnpm build
pnpm preview
```
