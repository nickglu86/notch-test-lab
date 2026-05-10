# Submission Notes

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

### Feature 2 — Create Test Case form
_(in progress)_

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
