# CLAUDE.md

## Universal Standards (always apply)

### Language
- TypeScript strict mode preferred
- When using JavaScript: ES6+ only (arrow functions, destructuring, 
  template literals, async/await, optional chaining, modules)
- No implicit any, prefer unknown + narrowing over any

### Principles
- Separation of concerns: data, presentation, domain
- Single responsibility per file/component
- Composition over configuration
- Pure where possible — derive state, don't duplicate it
- Names communicate intent
- No dead code, no commented-out code
- Readable beats clever

### Quality
- Every async surface handles loading, error, and empty states
- Errors are user-actionable with a retry path
- Semantic HTML first, ARIA only when semantics aren't enough
- Tests cover behavior, not implementation details
- Handle edge cases explicitly: empty arrays, null/undefined values, 
  boundary inputs, rapid user interaction (double clicks, race conditions), 
  long strings, missing data, and network failures. If a case can happen 
  in production, the code should handle it — not crash or silently break.

---

## Project-Specific — Notch Test Lab

### Stack
- **Framework**: React 19 + TypeScript (strict)
- **Bundler/dev**: Vite 7
- **Styling**: Tailwind CSS v4 + `class-variance-authority` + `clsx` + `tailwind-merge` (shadcn-style)
- **Routing**: React Router v7 (`react-router-dom`)
- **Icons**: `lucide-react`
- **Testing**: Vitest 4 + `@testing-library/react` + `@testing-library/jest-dom` + jsdom
- **State management**: local React state + custom hooks (no external store)
- **API**: mock server at `http://localhost:3001`; Vite dev server proxies `/api` → `:3001`. Source in `api-server/`.

### Architecture
- **Path alias**: `@/*` → `src/*`
- **Folder structure**:
  - `src/pages/` — route-level components (`policies`, `policy-tests`, `new-test`)
  - `src/components/` — shared composite components (`layout`, `policy-card`)
  - `src/components/ui/` — primitives (`button`, `card`, `badge`, `input`) — shadcn pattern with `cva` variants
  - `src/hooks/` — reusable hooks (`use-policy`, `use-keyboard-shortcut`)
  - `src/lib/` — utilities (`api.ts` for fetch wrappers, `utils.ts` for `cn()` etc.)
  - `src/types/` — shared TS types (`types/index.ts`)
- **Component patterns**: file names kebab-case, named exports for primitives, default-or-named per component file (match existing convention before adding).
- **Data fetching**: custom hooks wrapping `fetch` against `/api/*`. No TanStack Query — keep dependencies minimal and match the existing pattern in `use-policy`.

### Assignment-specific notes
- Goal: build "Test Lab" — list policies, view/run tests for a policy, create new test cases.
- The API simulates **slow LLM execution + errors + inconsistent shapes**. Loading/error/empty states are graded.
- Skeleton has **4 known bugs**. Find them, fix them, document each in submission notes.
- Each part = a **separate commit**. Don't squash. Suggested commits: bug fixes (1 per bug or 1 grouped), Feature 1, Feature 2, polish/README, optional bonus.
- Bonus (pick one if time): one component + one hook test, keyboard nav, or optimistic updates.

### Workflow
- **Agents**: dispatch `frontend-tester` in parallel after a component is scaffolded; run `frontend-reviewer` before final commit.
- **Skills**: `/scaffold-component <Name>` for new components.
- **Plan**: use the built-in Plan agent at the start and after each major phase to validate next steps.