# Antmill project rules

## Mandatory completion and deployment policy

These rules apply to every change to this game, including gameplay, UI, assets, balance, bug fixes, refactors, and documentation.

1. **A task is not complete when code is edited, a commit is created, or a pull request is merged.** It is complete only after the production GitHub Pages deployment has succeeded.
2. Before reporting completion, verify the GitHub Actions run for the commit that reached the deployment branch:
   - automated tests pass;
   - production build passes;
   - the Pages artifact is uploaded;
   - the Pages deployment step completes with a successful conclusion.
3. If any test, build, or deployment step fails:
   - inspect the failing job's logs and identify the actual root cause;
   - fix the cause rather than merely rerunning blindly;
   - run the relevant checks again;
   - merge the correction and wait for a new production deployment to succeed.
4. Continue investigating and correcting deployment failures until deployment succeeds, or clearly report the specific blocker if an external permission/service issue prevents further progress. Never describe an unsuccessful or still-running deployment as complete.
5. After successful deployment, report the deployed game URL, the successful Actions run, and the test/build/deployment results. If deployment has not succeeded, report that explicitly and do not use completion language.
6. Apply this policy on every future change. Do not assume that a previous successful deployment validates a later change.

## User's explicit completion requirements

- Complete deployment first, then report.
- If deployment fails, find and analyze the cause, fix it, deploy successfully, and only then report completion.
