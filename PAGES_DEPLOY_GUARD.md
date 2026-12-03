# GitHub Pages deployment guard

GitHub Pages is configured as `build_type=legacy` and `public=true` from branch `main`. A push to `main` therefore publishes this site publicly immediately. Keep every `main` push behind recorded T3 approval; do not treat a local commit, test pass, or branch push as publishing approval.
