# Project Tracking — Roadmap

Project Tracking is an offline workbench for studying human movement in your own consented recordings. Each kind of movement gets its own module, built on the same foundations: step through frames, measure visible motion, review the events by hand, and compare the result against what the person says they actually did.

We start with typing. Every later module reuses what we learn there.

## Modules

| Stage | Module | What it studies | Status |
| --- | --- | --- | --- |
| 1 | **ThumbTrace** — typing | Thumb dips and heights while typing on a phone | Pilot done: 2 clips, tracker, reviewer, CLI, tests |
| 2 | Handwriting | Pen and hand movement while writing | Planned |
| 3 | Lip movement | Mouth shape and timing while speaking | Planned |
| 4 | Eye movement | Gaze direction, blinks and fixations | Planned |
| 5 | Facial tracking | Expression and head pose landmarks | Planned |
| 6 | Body motion | General movement and gestures | Planned |

The order may change as we learn from each stage.

## Shared foundations

Each new module should reuse the pieces proven in ThumbTrace, not rebuild them:

- **Frame access.** Exact-frame decoding with FFmpeg, plus browser sampling for quick review.
- **Calibration.** A reference line or region marked once per clip.
- **Event detection.** Find candidate movements, then let a human include, exclude or add them.
- **Ground truth kept separate.** What the person reports doing is stored apart from the measurements and compared only at the end.
- **Measurement-only exports.** Trace and CSV files hold numbers, not video or snapshots.
- **Regression checks.** Each module keeps a small private set of pilot clips and a `verify` script.

## Ground rules for every module

- Record only people who have agreed to take part, and only for this experiment.
- Process everything locally. Do not upload recordings or personal data.
- Never record passwords, PINs, private conversations or people who have not agreed.
- Keep private recordings outside the repository. The public repo holds code, tests and synthetic demo data only.
- Report results honestly. A match on familiar clips does not show that a method works on new ones.

## Next steps for typing

- Record more consented practice clips at a steady angle and frame rate.
- Fix the thumb assignment in the second pilot, where several left-side keys were assigned to the right thumb.
- Measure accuracy on clips that were not used to develop the tracker.
- Gather the shared pieces into a common core before starting stage 2.
