# AGENTS.md: inference-snaps-lab-dashboard

## Rule: never write to Canonical repositories

**This project writes only to its own three repositories under
[github.com/mbarzegary](https://github.com/mbarzegary):
`inference-snaps-lab-tests`, `inference-snaps-lab-machines` and
`inference-snaps-lab-dashboard`. It never changes anything in a `canonical`
repository or in any other account.** That covers commits, branches, forks, pull
requests, issues, comments, labels, reactions and workflow runs.

Reading public Canonical repositories is allowed.

1. **Limited tokens.** Only fine-grained tokens with `mbarzegary` as resource owner.
   Never a classic token.
2. **One write path.** Every GitHub write goes through `scripts/github-write.sh` in
   `inference-snaps-lab-tests`, which refuses any target not listed in its
   `config/allowed-repos.txt`.
3. **No forks.** Never fork a Canonical repository or add a `canonical` git remote.
4. **No traces in upstream issues.** Link to issues outside this project only through
   `https://redirect.github.com/...`. Never write `@` mentions or `owner/repo#123`
   references.
5. **No normal GitHub login on the runner VM.** Never run `gh auth login` there.
6. **This rule is repeated** at the top of `AGENTS.md` in all three repositories.

Only the owner can change this rule, and only when the project moves to the
organization.

## How to work in this repository

- The dashboard is plain HTML, CSS and JavaScript with no framework, build step or
  server code. It only **reads** the `results` branch of `inference-snaps-lab-tests`
  with the read-only `lab-dashboard-read` token. It never writes to GitHub.
- This repository contains no results.
- Keep the token only in the open browser tab. Never put it in the address, a file or a
  log.
- Load no scripts from other sites. Show report text as plain text
  (`textContent`), never as HTML.
- AI sessions write files and give instructions. **The owner runs every command.**
