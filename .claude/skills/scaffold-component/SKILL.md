---
name: scaffold-component
description: Scaffold a new typed React component with co-located types and a test stub. Invoke when starting a new component — generates the file structure (Component.tsx, optional Component.types.ts, Component.test.tsx) following the project's CLAUDE.md conventions.
---

When invoked, scaffold a new React component following these conventions.

## Inputs to clarify (if not provided)

- Component **name** (PascalCase)
- **Location** (default: `src/components/<Name>/`)
- **Kind**: presentational (props-only) or container (fetches/owns data)
- Key **props** or data shape

If the user has only given you a name, ask once for the missing pieces — don't guess at a complex component's data shape.

## Output structure

Create a folder `<Name>/` containing:

1. **`<Name>.tsx`** — the component
   - Functional component, default export
   - Explicit `Props` interface, named export
   - For containers: explicit handling of loading / error / empty / populated branches
   - Semantic HTML; no div soup
   - `aria-live` / `role="status"` on async status surfaces

2. **`<Name>.types.ts`** — only if types are non-trivial (3+ types, shared across files, or includes a domain schema). Otherwise inline in the component file.
   - Prefer Zod (or equivalent) schemas for external/API data, with inferred types.

3. **`<Name>.test.tsx`** — test stub
   - Imports + RTL setup
   - `describe('<Name>')` block with `it.todo` placeholders for the states that apply
     - Container: loading, error, empty, populated, interactions
     - Presentational: prop variations, edge cases, branching logic
   - The `frontend-tester` subagent can be dispatched to fill these in afterward (in parallel with continued implementation).

4. **`index.ts`** (optional) — re-export the component and `Props` for cleaner imports

## Quality bar

- TypeScript strict — no `any`, props explicitly typed
- No premature abstraction — keep it concrete until the second use
- Names communicate intent
- File ≤ 150 lines; if it grows past that, split before continuing

## After scaffolding

Briefly state what was created (paths and a one-line summary of each), then suggest the next move — typically: "Dispatch `frontend-tester` to fill the test stub while we wire up the data layer."
