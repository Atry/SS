# 三国与沙盘 (Sanguo & Shapan, SS; formerly 三国&沙盘, 三国&沙场 and 王座与卡牌 / Throne & Cards)

A Heroes-of-Might-and-Magic-style strategy game where battles are played with cards, set in a magic Three Kingdoms world. Everything ships as one HTML file.

- Build: `python3 tools/build.py` writes `dist/index.html`.
- Design rules and tools: see `docs/DESIGN.md`.

## Deployment (GitHub Pages)

Every push to `main` runs `.github/workflows/pages.yml`, which builds the site with `tools/build_site.py` and deploys it to GitHub Pages.

Versions follow [semver](https://semver.org). Only a major version may break saves; minor and patch versions always keep saves working. Each major version is deployed at its own path:

| Path | Versions | Save key |
| --- | --- | --- |
| `/v4/` | 4.x (current) | `throne-cards-save-v6` |
| `/v3/` | 3.0.0 (frozen) | `throne-cards-save-v5` |
| `/v2/` | 2.0.0 (frozen) | `throne-cards-save-v4` |

The site root redirects to the current major and lists the older ones. `SAVE_LINE` holds `<major> <save key>` for the current major.

Earlier version names map to semver as follows: v2.0 → 2.0.0, v3.0 → 3.0.0, v3.1 → 4.0.0, v3.1.1 → 4.0.1, v3.2 → 4.1.0.

When a change breaks saves (the save key in `src/game.js` changes):

1. Copy the last build of the current major to `releases/v<major>/index.html`.
2. Bump the major version in `src/game.js` and write `<new major> <new save key>` into `SAVE_LINE`.

The build fails if the version is not semver, or if the save key or major version disagrees with `SAVE_LINE`, so an incompatible build can never overwrite an existing path.
