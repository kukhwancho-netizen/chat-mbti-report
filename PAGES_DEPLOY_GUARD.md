# GitHub Pages deployment guard

GitHub Pages is configured as `build_type=legacy` and `public=true` from branch `main`. A push to `main` therefore publishes this site publicly immediately. Keep every `main` push behind recorded T3 approval; do not treat a local commit, test pass, or branch push as publishing approval.

Before merging, separately approve and perform the Pages source transition from branch publishing to GitHub Actions; until then, a merge to main can publish immediately. The workflow is manual-only on main because the current github-pages environment permits only main/gh-pages branches, not release tags. Its execution and any public release require separate release approval. Do not run it as part of local testing.
