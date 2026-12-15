# Project Tracking

[![CI](https://github.com/RonaldoMudiwa/Project-Tracking/actions/workflows/ci.yml/badge.svg)](https://github.com/RonaldoMudiwa/Project-Tracking/actions/workflows/ci.yml)

Project Tracking studies human movement in consented recordings, one module at a time. It starts with typing. Handwriting, lip, eye, facial and body movement are planned next. See the [roadmap](ROADMAP.md).

## Module 1: ThumbTrace

An offline workbench for studying thumb movements in your own typing videos. Step through a recording, compare left and right thumb height, mark likely dips, then test your guess against the phrase you actually typed.

**No login, installation or cloud processing is needed for the browser app.** No API key, model download, analytics or package install. Use a modern desktop browser. The exact-frame command line tool is optional.

## Try it in a minute

1. Open `index.html` in the project folder. The demo uses simulated movements. If a browser blocks local scripts, use the self-contained `ThumbTrace.html` in the release archive.
2. Click a frame number. Use the arrows or the timeline to check the frames on either side of the dip.
3. Choose **Open video**. Use a short, steady practice clip with the phone edge and both thumbs visible. Mark the two ends of the near edge of the phone, where the thumbs disappear behind it.
4. Choose **Thumb tips visible** or **Just the tops visible**. Set the recording rate and tick **Mirrored recording** if needed. Choose **Analyse video**.
5. Check the overlay against the case. Exclude false dips and mark missing ones. When the tips are visible, the panel suggests an approximate QWERTY column for each movement.
6. Write your guess before checking the answer. Use **Save trace** for a reloadable, measurement-only session. **Save CSV** exports only the included movements. Save before opening another clip or closing the page.

**Open trace** works with both browser and command line results. It draws a diagram from the measurements. The recording, snapshots and the two text fields are excluded from the app's exports. Keep exported measurements private too.

### What the result means

The program tracks visible motion. The original word guesses came from human interpretation of timing, the estimated keyboard columns and language context. There is no trained sentence decoder. A camera facing the back of the phone cannot confirm a key, row, correction or word boundary. Even a perfect match between dip count and character count can be coincidental.

Use recordings made for this experiment with the typist's permission. Never record passwords, PINs or unrelated private conversations. All demo data is synthetic.

## Reproduce the pilot

Keep the separate `ThumbTrace-Private` directory beside the repository. The demo and unit tests work without it. Open either private `replay.html` for the original view or load `result.trace.json` into this app. The original reviewed events and rebuilt analysis are separate.

| Trial | Source frames | Reviewed single-thumb movements | Rebuilt candidates | Largest timing difference | Reported character count |
| --- | ---: | ---: | ---: | ---: | ---: |
| First, thumb tops | 182 | 10 | 10 | 1 frame | 14 |
| Second, thumb tips | 154 | 15 | 15 | 1 frame | 15 |

These two 30 fps clips were used to develop the tracker. The comparison tests repeatability on familiar recordings. It cannot establish typing accuracy on new videos.

For the exact-frame route, install Node.js 20 or later and put `ffmpeg` and `ffprobe` on PATH. No npm dependencies are required. In PowerShell or a terminal, run from the project root.

```sh
node --test
node scripts/verify.js ../ThumbTrace-Private
node scripts/analyse.js ../ThumbTrace-Private/second/recording.mp4 --edge 94,368,334,361 --mode tips --out private/trial-01
```

For a new recording, change the input path and the edge. Give the two endpoints as `x1,y1,x2,y2` in the displayed frame's original pixel size, measured from the top left after rotation. The coordinates shown in the browser are for its working image, which can be downscaled. Use a new output name on every run.

| Option | Meaning |
| --- | --- |
| `--mode tips` | Default. Flag dips that stay above the edge. |
| `--mode tops` | Follow the visible thumb tops when the tips are hidden. |
| `--mirror` | Reverse camera sides for mirrored recordings. |
| `--level 5` | Minimum fall and recovery, in units of 1/240 phone width. |
| `--out private/trial-01` | Save `.trace.json` and `.csv`. Existing results are protected. |

The browser samples a selected time grid, up to 1,800 samples. Native seeking can miss or repeat frames, especially with variable-rate footage. The CLI decodes in presentation order using source timestamps, up to 50,000 frames, and includes flagged events in its CSV. Use the CLI for timing comparisons. Both paths ignore audio.

## Develop locally

```sh
git status
git switch -c experiment/next-clip
node --test
node scripts/pack.js exports/ThumbTrace.html
```

Edit the source files and reload `index.html`. Regenerate a standalone copy under a fresh name when ready. No server required. See [the method](docs/METHOD.md), [development guide](CONTRIBUTING.md) and [experiment log template](docs/EXPERIMENT.md).

| Path | Purpose |
| --- | --- |
| `src/tracker.js` | Align the phone and measure visible contours from RGBA frames. |
| `src/analysis.js` | Detect dips, identify possible hovers, format CSV, and compare strings. |
| `src/app.js` and `src/style.css` | Offline reviewer, video sampling, annotations, visualisation and exports. |
| `scripts/analyse.js` | FFmpeg input and original timestamps. |
| `reference/` and `scripts/replay.js` | Recovered replay templates, saved contour method and offline reconstruction. |
| `scripts/verify.js` | Optional private regression test using the two pilot clips. |
| `tests/` | Local, dependency-free tests using artificial data. |
| `.github/workflows/ci.yml` | Privacy guard, tests on Node 20 and 22, and standalone build on every pull request. |
| `.github/workflows/release.yml` | Publishes the standalone app as a GitHub release when a `v*.*.*` tag is pushed. |

## Keep a backup

The release includes a Git working tree on `main` and a portable Git bundle. If extraction drops the hidden `.git` folder, run `git clone ThumbTrace.bundle thumbtrace-restored` from the folder containing the bundle. The project has no configured remote and requires no account. Keep the private archive outside any shared repository.
