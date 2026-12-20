# 王座与卡牌 (Throne & Cards)

A Heroes-of-Might-and-Magic-style strategy game where battles are played with cards. Everything ships as one HTML file.

- Build: `python3 tools/build.py` writes `dist/index.html`.
- Design rules and tools: see `docs/DESIGN.md`.

## Deployment (GitHub Pages)

Every push to `main` runs `.github/workflows/pages.yml`, which builds the site with `tools/build_site.py` and deploys it to GitHub Pages.

Each save-incompatible line of the game has its own path, named after the first version of that line:

| Path | Versions | Save key |
| --- | --- | --- |
| `/v3.1/` | v3.1 and later (current) | `throne-cards-save-v6` |
| `/v3.0/` | v3.0 (frozen) | `throne-cards-save-v5` |
| `/v2.0/` | v2.0 (frozen) | `throne-cards-save-v4` |

The site root redirects to the current line and lists the others. `SAVE_LINE` records the current path and its save key.

When a change breaks saves (the save key in `src/game.js` changes):

1. Copy the last build of the current line to `releases/<current path>/index.html`.
2. Write `<new version> <new save key>` into `SAVE_LINE`.

The build fails if the save key changes without a new `SAVE_LINE`, so an incompatible build can never overwrite an existing path.
