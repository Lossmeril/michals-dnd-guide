@AGENTS.md
@docs/ruleset-overview.md
@docs/visual-language.md

## Packages

- **Yarn only** (Yarn Berry, `nodeLinker: node-modules`). Add packages with `yarn add <pkg>`, never `npm install`; never create a `package-lock.json`.
- **Adding a package must not re-resolve the lockfile.** After `yarn add`, `git diff yarn.lock` should show only the new package and its dependencies. If other packages moved (e.g. Tailwind 4.3.3 → 4.3.5 pulled in an ESM-only `magic-string` that Turbopack couldn't load, 2026-12-09), restore `yarn.lock` from git and add the package again.
- **After changing `node_modules`, restart the dev server and delete `.next`**: Turbopack's cache keeps old module lookups and shows misleading errors ("install sass") until it's cleared.
