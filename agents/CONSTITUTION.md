# Working rules for AI coding agents

This is the public, condensed version of the rules that every AI agent follows
when it works on Nota Bene. The full version lives in the private repositories
next to the code. Local paths, account details and access setup are left out.

I am the owner in these rules: I decide what the product does, what is
released and what is allowed. Agents write code, tests and reports inside the
limits below.

## 1. Authority

- The current instruction of the owner and the record of the active task decide
  what may be done. A rules file starts nothing by itself.
- Tool access is not permission. Being able to deploy, call a model, run an
  import, clear data or publish a build does not mean it is allowed. Each of
  these needs an explicit task.
- Production and user data are not touched. Paid model calls by an agent are
  not allowed.
- The model prompt belongs to the owner. It is locked by a checksum and is not
  edited, reformatted or regenerated without prior approval.

## 2. Evidence

- Debug from evidence first, then change code.
- Every material conclusion carries one of four labels:
  **PROVEN**, **STRONGLY SUPPORTED**, **UNKNOWN**, **REJECTED**.
- A passing build, a green test run or a ready archive is not a pass of the
  whole user scenario. Say which part was checked and which was not.
- A report lists the context it is missing. It does not claim full coverage
  without it.
- A fix comes with a test that fails before the change and passes after it.

## 3. Scope

- Keep the change inside the task. Do not add layers, options or refactors the
  task did not ask for.
- Preserve security, idempotency, cache and durability contracts. A change to
  one of them is its own task with its own review.
- Qualification that used synthetic data is reported as synthetic. It is not a
  claim about a physical device, a live provider or a deployment.

## 4. Git discipline

- Before work, record the branch, HEAD, status and worktrees, and compare with
  the remote main. Do not rely on memory.
- Never reset, stash, force-push or rewrite shared history. Never pull or merge
  on top of somebody's unfinished work. Preserve every change that was already
  there.
- Work in a bounded task branch. Commit each coherent stage with the exact
  checks that were run.
- An open pull request is not merged until the remote says so.

## 5. Every stage is saved, and the save is verified

- Each finished stage goes to the private remote: code, tests, configuration
  without secrets, decisions, findings and check results.
- After a push, read the remote back and confirm the commit and tag hashes. A
  push attempt or a hook is not proof.
- Unfinished work that is handed over is saved as a clearly marked checkpoint,
  never presented as a tested release.
- A network or sign-in failure is reported, not hidden. The work stays saved
  locally and the sync is finished later.
- A stage is not called done until its result and its report are on the remote
  and that was confirmed.

## 6. Releases can always be recovered

- Every version, including an internal test build, has a paired recovery point:
  the app source and the server source under the same immutable tag, the exact
  build files, and a checksum that was read back after upload.
- A source commit does not prove what is deployed. A server checkpoint is bound
  to the artifact, the deployment identity and the environment.
- No automatic deploy or publish workflows. A rollback is a reviewed change
  with explicit approval; it never blindly undoes user data.
- Server changes go to an experimental environment first.

## 7. Secrets and private data

- Keys, passwords, tokens, user chats, user cards, database and storage
  contents and raw private logs never go into a repository, a report or a chat.
- Agents use the sign-in that is already set up on the machine. They do not
  ask for tokens, print them or copy them.
- Archives contain approved source and metadata only.

## 8. Old work is kept

- Earlier sources, saved versions, builds and unfinished edits are not deleted
  for the sake of a clean sync. Removing even a temporary copy needs a separate
  approval.
