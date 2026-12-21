# @james-pre/monorepo

Tools for managing npm monorepos, mostly just for releasing their workspaces.

Workspaces come from the `workspaces` in the root `package.json`.
Each release is tagged `<id>@<version>`, where the ID is the name of the workspace's directory, like `config@1.2.0`.
A workspace inside another one has that workspace's ID followed by the path between them, like `tasks/mobile`, and its files don't count as changes to the outer workspace.
If it has no `version`, it's released as part of the outer workspace instead: its files count as the outer workspace's, and release commands leave it out.
Commands take a workspace by its ID, its package name, or its path.
Private workspaces can be released too, but `changed`, `log`, and `create-tags` leave them out until they have a release.

```sh
monorepo release changed        # workspaces that changed since their latest release
monorepo release log config     # commits since the latest release
monorepo release patch config   # bump, commit, tag, and push a release
monorepo rl history config      # `rl` is short for `release`
```

`version` releases several workspaces in one commit, tagging each one:

```sh
monorepo rl version client:patch server:patch core:minor duck:1.1.0
```

`update` sets the version of a workspace that other workspaces depend on.
Without a range, it uses the current version and keeps each existing operator, like `^` or `>=`; a range is written exactly:

```sh
monorepo rl update client server --to core
monorepo rl update client server --to core@^1.2.3
```

In a release workflow, `resolve` finds the workspace for a tag, checks that the tag matches its version, and sets the `path`, `id`, `name`, `version`, and `private` outputs:

```yaml
- name: Resolve package
  id: resolve
  run: npx monorepo release resolve "$TAG"
  env:
      TAG: ${{ github.event.release.tag_name }}

- name: Publish
  if: steps.resolve.outputs.private == 'false'
  run: npm publish
  working-directory: ${{ steps.resolve.outputs.path }}
```
