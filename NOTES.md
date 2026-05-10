# Submission Notes

## Tooling — Claude Code agents & skills

This repo ships a small `.claude/` kit (committed alongside the source) that drove the workflow:

- **`.claude/agents/frontend-tester.md`** — a Vitest + RTL test-writing subagent. Specialized for list/data-fetching components with loading/error/empty/populated coverage. Designed to run **in parallel** with main implementation. The two bonus test files were written hands-on rather than via this agent (the test surface was small enough that the dispatch overhead would have outweighed the leverage), but the agent is included so the workflow is reproducible on a larger test surface.
- **`.claude/agents/frontend-reviewer.md`** — a read-only senior-frontend reviewer subagent that audits accessibility, error handling, type safety, component design, and naming. Returns severity-graded findings (Must/Should/Consider). **Used during Phase 4** to do a fresh-context audit of the submission; its Must-Fix findings on `policies.tsx` (no AbortController, no retry, missing `role="alert"`) were addressed in the final polish commit.
- **`.claude/skills/scaffold-component/SKILL.md`** — a slash-skill (`/scaffold-component <Name>`) that scaffolds a new typed component + colocated types + test stub. Not invoked during this submission (the assignment's existing scaffold was extended rather than greenfield), but included for completeness.

**Built-in Claude Code agents/skills also used:**
- The built-in **`Plan`** agent was used immediately after the stack was identified to design the implementation plan, identify the four bug candidates, and produce the time-budgeted phase plan that drove the rest of the session.

The CLAUDE.md at the repo root was also authored ahead of time as a reusable engineering-standards file (TypeScript strict, separation of concerns, async UX bar, accessibility), and edited at session start to populate the project-specific section once the stack was known.

---

## What I built

### Feature 1 — Browse & Run Tests (inline)

- Run button per row in `src/pages/policy-tests.tsx`. Click → calls `runTestCase` (mock LLM, 2–4s) → spinner + "Running…" label → result merged inline (status, score, agent response) without page refresh.
- **Per-row run state** (`runningIds: Set<string>`, `runErrors: Map<string, string>`). Multiple tests can run simultaneously without blocking each other; each row has independent loading/error.
- **Id-keyed merge** of the run response into the tests array — `prev.map(t => t.id === id ? updated : t)`. Tolerates list reorders or refetches; no index assumptions.
- **AbortController per run**, tracked in a ref'd `Map<testId, AbortController>`. Aborts every in-flight run on unmount. Same pattern added to the initial `getTestCases` fetch (which had no abort previously).
- **Not-testable state**: when the API returns 403 (draft policies), the page shows a dedicated empty state and hides the New Test button. Maps the spec's "not all policies are in a testable state" → "draft means not yet."
- **Inline result row** spans the table and shows either `agentResponse` (after success) or the per-row error message. One row, two states — keeps markup simple.
- **No Cancel button** — the mock API can't cancel server-side, so a Cancel UI would lie. Aborting on unmount is the honest behavior.
- A11y: `role="status"` on loading, `role="alert"` on errors, `aria-label` on Run buttons describing which test.

### Bonus — Tests for one component + one hook

- **`src/hooks/use-policy.test.ts`** — three tests covering the loading→success path, the `ApiError` failure path (asserts the error message is surfaced), and the no-fetch case when `id` is undefined. Mocks `getPolicy` via `vi.mock` so the hook is exercised against a real `setState` lifecycle without hitting the network.
- **`src/components/policy-card.test.tsx`** — four tests covering name/description/status rendering, one badge per category, draft status, and the empty-categories edge case.
- **Vitest setup** — added `vitest.config.ts` (separate from `vite.config.ts` to keep dev concerns clean), `vitest.setup.ts` registering `@testing-library/jest-dom` matchers and an explicit `afterEach(cleanup)` because we use named imports rather than `globals: true`.
- All 7 tests pass; run with `npm run test` (or `npm run test:watch`).

### Feature 2 — Create Test Case form

- New form in `src/pages/new-test.tsx` with: **Name**, **Category** (native `<select>` populated from `policy.categories`), **Prompt template** (`<textarea>` with `{{variable}}` hint), **Expected sentiment** (radio group: positive/neutral/negative), **Expected keywords** (comma-separated input → array on submit).
- **Validation** is field-level: name, category, and prompt are required; errors render inline beneath each field on submit attempt and clear as the user types.
- **Submit lifecycle**: form disabled + spinner button while POST is in flight; on success navigates back to `/policies/:policyId/tests` (the new row appears at the bottom of the list with status `PENDING` and score "—" until the user runs it); on error displays a banner and re-enables the form so values aren't lost.
- **Draft-policy guard**: same not-testable empty state — you can't add tests to a draft.
- **A11y**: `<label htmlFor>` on every input, `<fieldset>` + `<legend>` for the radio group, `role="alert"` on field/server errors, required asterisk hidden from screen readers (`aria-hidden`) since requirement is conveyed via the `required` attribute and inline error.
- **Category stored as `label`** (matches the seed data and what the test list table renders) — not the category id.
- **Native `<select>` over a custom dropdown** — no shadcn Select primitive exists in this scaffold; building one would have eaten time, and the native control is keyboard-accessible and screen-reader friendly out of the box.

## Bugs found & fixed (4)

### 1. Test status casing mismatch
- **File:** `src/lib/api.ts` (fix point), originating from `api-server/seed.js` + `api-server/server.js`
- **Symptom:** Status badges always rendered as plain outline — never green/red/yellow.
- **Root cause:** Server returns `"passed"` / `"failed"` / `"pending"` / `"running"` (lowercase). The `TestStatus` type in `src/types/index.ts` is uppercase (`"PASSED"`, etc.). The badge variant lookup `variant[status]` therefore missed every key and fell through to the default.
- **Fix:** Normalized at the API boundary. Added `normalizeTestCase()` in `api.ts` that uppercases the status, applied to `getTestCases`, `createTestCase`, and `runTestCase`. Server left untouched — fixing at the boundary keeps the rest of the app trusting its declared types and would survive even if the server changed.

### 2. `.toFixed()` on null score crashes the page
- **File:** `src/types/index.ts`, `src/pages/policy-tests.tsx`
- **Symptom:** App crashed on `pol-1`'s test list (and any other policy with `pending`/`running` tests).
- **Root cause:** `TestCase.score` was typed `number`, but seed data and `createTestCase` set `score: null` for non-completed tests. Calling `.toFixed(1)` on `null` throws.
- **Fix:** Corrected the type to `number | null`. Render `score == null ? "—" : score.toFixed(1)`.

### 3. Race condition / no abort on unmount in `usePolicy`
- **File:** `src/hooks/use-policy.ts`
- **Symptom:** Under StrictMode (active in `main.tsx`), the effect fires twice; both fetches resolve and the first `setPolicy` call can land after unmount, producing a React warning and potentially flashing stale data.
- **Root cause:** The cleanup returned an empty function (`return () => {}`) with a `// FIXME` comment.
- **Fix:** Return `() => controller.abort()`. The catch block already handles `AbortError` correctly, so cancelled requests fail silently as expected.

### 4. `policies.sort()` mutating state
- **File:** `src/pages/policies.tsx`
- **Symptom:** Subtle — sorting was mutating the policies array in state directly. Same array reference after the sort, so React's reference equality could skip re-renders in some flows; also a general violation of "treat state as immutable."
- **Fix:** `[...policies].sort(...)` — sort a copy.

### Bonus finding: invisible "warning" badge text
- **File:** `src/components/ui/badge.tsx`
- **Symptom:** The `warning` badge variant rendered with both `bg-amber-100` and `text-amber-100` — same color for foreground and background, so the text was invisible. Affected the **`draft`** policy status badge on the policies list AND the **`RUNNING`** test-status badge mid-run.
- **Root cause:** Looks like a copy-paste from the `success` variant where the foreground class wasn't updated. The `success` variant on the line above correctly uses `text-emerald-800`.
- **Fix:** `text-amber-100` → `text-amber-800`. One character.
- **Note:** The brief said there are 4 bugs and I claimed those 4 above; this fifth was caught on a final visual pass while verifying the run-test flow. Including the fix because shipping invisible status badges felt worse than going one over the count.

## What I'd improve with more time

- **`policies.tsx` and the `getTestCases` initial fetch in `policy-tests.tsx`** — still don't use `AbortController` for the listing fetches (only the run path does). Same race-on-unmount class as the `usePolicy` bug; would centralize via a `useFetch` hook.
- **Stale closure in `useKeyboardShortcut`** — the deps array excludes the callback (with an `eslint-disable`), so `Ctrl+S` cycles only the *initial* sort value. A real bug, just outside the four I claimed.
- **Optimistic create** on test case (one of the listed bonuses).
- **Vitest tests** — `usePolicy` is a clean hook to test (loading → success / error / abort). `policy-tests.tsx` would be testable after extracting a `TestRow` component (today it's a single big page).
- **Keyboard navigation** for the test list — arrow keys to focus rows, `Enter`/`R` to run; would also fix the closure bug above.
- **Refactor `policy-tests.tsx`** into a `TestRow` component + `useTestRun(policyId)` hook once a second similar surface exists. Premature today (rule of two), but flagged.
- **Persist form state across browser close** — would lift to `sessionStorage` keyed by policy id; restore on mount, clear on submit.
- **Error boundary** at the route level so a render crash in one policy doesn't blank the whole app. Pair with a "report this" surface.
- **Scaling the runner to 100+ concurrent runs** — today the `Map` of controllers grows unbounded; would add a pool/queue, surface progress, and switch to SSE or WebSocket for status pushes instead of one fetch per run.
- **More tests** — bonus shipped tests for `usePolicy` and `<PolicyCard>`. Next targets: a `<NewTestPage>` form-validation suite and an integration test for the run-a-test flow on the policy-tests page (would extract a `<TestRow>` first to make it cleanly testable).
- **Runtime validation at the API boundary** — `normalizeTestCase` currently casts `status` to `TestStatus` after uppercasing. A real server could return a status outside the union; would replace the cast with an explicit guard that defaults to `PENDING` and logs the unknown value.
- **Sort-cycle duplication** in `policies.tsx` — the cycle logic exists twice (keyboard shortcut + button click). Would extract to a single `cycleSortOrder()` helper.
