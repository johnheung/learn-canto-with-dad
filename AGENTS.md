# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Shipping changes: always finish the whole process

When the user asks for a change to this app, don't stop at a pushed branch. Carry it through to an installable build:

1. Make the change on the session's branch; run `npm run typecheck` and `npm test` and fix any failures.
2. Commit, push, and open a pull request into `main`.
3. Check the PR: CI status, review comments, merge conflicts. Fix anything that needs it.
4. Once it's clean, merge the PR into `main` (the user has given standing approval for this).
5. Merging starts the **EAS Build (Android)** GitHub Actions workflow. Wait for it to finish (it takes ~15–20 min; use a background wait, not repeated manual checks). If it fails, find the cause, fix it, and repeat from step 2.
6. Give the user the install link from the end of the *Build on EAS* step's log (`https://expo.dev/accounts/johnheung/projects/<project>/builds/<id>`), with a short list of what to try in the new version.

Changes that only touch `*.md` files don't trigger a build; for those, stop after the merge and say so.
