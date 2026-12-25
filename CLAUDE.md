# Working in this repo

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the checks to run before pushing and
the conventions to follow.

## Commits

The repo owner is the author of every commit. Netlify and Railway decide whether
to deploy a commit by who wrote it, so one written by "Claude" may not go live
if this repo becomes private.

- Commit with:

  ```bash
  git commit --author="kdnth <179724249+kdnth@users.noreply.github.com>"
  ```

  For a merge, a cherry-pick or a rebase, check the author afterwards with
  `git log -1 --format=%an` and fix your own unpushed commits with
  `git commit --amend --no-edit --author="..."`.
- Leave the committer and commit signing as they are set up. Don't change
  `user.name` or `user.email`.
- Credit Claude with a `Co-Authored-By` line at the end of the message.
- Never rewrite commits that are already on GitHub to change their author.

Pushing to `main` puts the change live on builp.kdnth.co. Other sessions push
here too, so run `git fetch origin main` first. If it moved, bring those commits
in and run the checks again.

## License

The code is private property, all rights reserved. See [LICENSE](LICENSE).

- Don't describe builp as open source or MIT, and don't add or change a license
  unless the owner asks.
- The course-writing skill in `.claude/skills/builp-course` has its own terms in
  its `LICENSE.txt`. Keep that file in the skill, because people download it.
- Before adding a package that ships in the app, check its license. MIT,
  Apache-2.0, BSD and ISC are fine. Ask the owner about anything else, above all
  GPL, AGPL, or "non-commercial" terms.
