# Drawlab

Adaptive straight-line drawing trainer. Draw between two dots as straight as you can; do well and the next round gets farther apart.

**Live site:** [https://willmarl.github.io/drawlab/](https://willmarl.github.io/drawlab/)

## Features

- Same two dots for a best-of-N round (default 3 attempts)
- Score from start accuracy, end accuracy, and straightness
- Difficulty = distance between dots (adapts from your best score)
- Sidebar controls for training params
- Light / dark / system theme
- Frontend only — settings and difficulty in `localStorage`

## Local development

```bash
pnpm install
pnpm dev
```

```bash
pnpm build
pnpm preview
```
