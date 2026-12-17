# Workflow

`main` is protected. Nothing is pushed to it directly.

1. Branch from the latest `main` with a prefix: `feat/`, `fix/`, `docs/`, `ci/` or `chore/`.
2. Commit small, focused changes with clear messages.
3. Push the branch and open a pull request. Fill in the template.
4. CI must pass: privacy guard, tests on Node 20 and 22, and the standalone build.
5. Squash-merge, then delete the branch.
6. To release, update `version` in `package.json` and `CHANGELOG.md` through a pull request, then either push an annotated tag such as `v0.2.0` on `main`, or use **Releases → Draft a new release** on GitHub with a new tag targeting `main`. The release pipeline tests, builds and attaches the standalone app.

# A daily development loop

1. Start with `git status` and create a descriptive branch. Choose one measurable change.
2. Keep the recordings and the experiment log outside the repository, or in `private/`. Copy the [experiment template](docs/EXPERIMENT.md) for a new run.
3. Record a short, consented practice phrase. Save the prediction before looking at the answer. Keep one new recording untouched for later evaluation.
4. Make the change, add a test, then run `node --test`. With the private archive, run `node scripts/verify.js ../ThumbTrace-Private` to catch movement timing changes. If a genuine improvement changes the baseline, record the evidence instead of tuning to the old counts.
5. Open `index.html`, check a small and a large window, and try adding and removing a movement. Save and reopen a trace. Compare the overlay with a real clip and the marker timing with FFmpeg.
6. Stage only intended files. Check `git diff --cached` and `git status --short` before committing. Keep raw footage, frame crops, logs, answers and generated replays private.

## Next experiments

- **More varied test clips.** Collect a held-out set at different angles and exposures. Report failures as well as successes.
- **Track quality.** Measure how often the edge drifts more than one key width. Add a manual re-anchor point when it does.
- **Calibration.** Replace fixed colour limits with per-recording calibration. Test with varied hands, backgrounds and light.
- **Word boundaries.** Allow uncertain spaces in the manual review. Compare guesses with and without that hint.
- **Evaluation.** Separate movement precision and recall (with independent touch times) from character edit distance. Do not fit thresholds on the held-out clips.

## Local Git

No account or network is needed for commits. If Git asks for an identity, configure the name and email you want for this repository. Preserve a new backup with `git bundle create ../thumbtrace-next.bundle --all` after committing. A bundle contains committed history only. Keep raw input files backed up separately.

If you later decide to use a Git host, create an empty **private** repository there and add its URL as a remote in your extracted source folder. Review the entire history before pushing. Hosting requires authentication with that provider. The included workflow runs only synthetic checks.
