import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { getTestCases, runTestCase, ApiError } from "@/lib/api";
import { usePolicy } from "@/hooks/use-policy";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TestStatus, type TestCase } from "@/types";

function statusBadge(status: TestStatus) {
  const variant = {
    [TestStatus.Pending]: "secondary",
    [TestStatus.Running]: "warning",
    [TestStatus.Passed]: "success",
    [TestStatus.Failed]: "destructive",
  } as const;

  return <Badge variant={variant[status] ?? "outline"}>{status}</Badge>;
}

export function PolicyTestsPage() {
  const { policyId } = useParams<{ policyId: string }>();
  const { policy, loading: policyLoading } = usePolicy(policyId);
  const [tests, setTests] = useState<TestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notTestable, setNotTestable] = useState(false);
  const [runningIds, setRunningIds] = useState<Set<string>>(new Set());
  const [runErrors, setRunErrors] = useState<Map<string, string>>(new Map());
  const runControllersRef = useRef(new Map<string, AbortController>());

  useEffect(() => {
    if (!policyId) return;

    setLoading(true);
    setError(null);
    setNotTestable(false);

    const controller = new AbortController();

    getTestCases(policyId, controller.signal)
      .then((data) => {
        setTests(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (err instanceof ApiError && err.status === 403) {
          setNotTestable(true);
          setLoading(false);
          return;
        }
        const message =
          err instanceof ApiError ? err.message : "Failed to load tests";
        setError(message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [policyId]);

  // Abort any in-flight test runs on unmount.
  useEffect(() => {
    const controllers = runControllersRef.current;
    return () => {
      controllers.forEach((c) => c.abort());
      controllers.clear();
    };
  }, []);

  async function handleRun(testId: string) {
    if (!policyId) return;

    setRunningIds((prev) => new Set(prev).add(testId));
    setRunErrors((prev) => {
      const next = new Map(prev);
      next.delete(testId);
      return next;
    });

    const controller = new AbortController();
    runControllersRef.current.set(testId, controller);

    try {
      const updated = await runTestCase(policyId, testId, controller.signal);
      setTests((prev) => prev.map((t) => (t.id === testId ? updated : t)));
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      const message = err instanceof ApiError ? err.message : "Run failed";
      setRunErrors((prev) => new Map(prev).set(testId, message));
    } finally {
      runControllersRef.current.delete(testId);
      setRunningIds((prev) => {
        const next = new Set(prev);
        next.delete(testId);
        return next;
      });
    }
  }

  if (policyLoading || loading) {
    return (
      <div className="text-muted-foreground py-12 text-center" role="status">
        Loading...
      </div>
    );
  }

  if (notTestable) {
    return (
      <div className="py-12 text-center">
        <Link
          to="/policies"
          className="text-sm text-muted-foreground hover:underline"
        >
          Policies
        </Link>
        <h1 className="text-2xl font-bold mb-2">
          {policy?.name ?? "Policy"}
        </h1>
        <p className="text-muted-foreground mb-4">
          This policy is in draft and can't be tested yet.
        </p>
        <Link to="/policies">
          <Button variant="outline">Back to policies</Button>
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12 text-center">
        <p className="text-destructive mb-4" role="alert">
          {error}
        </p>
        <Link to="/policies">
          <Button variant="outline">Back to policies</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link
            to="/policies"
            className="text-sm text-muted-foreground hover:underline"
          >
            Policies
          </Link>
          <h1 className="text-2xl font-bold">{policy?.name ?? "Policy"}</h1>
        </div>
        <Link to={`/policies/${policyId}/tests/new`}>
          <Button>New test case</Button>
        </Link>
      </div>

      {tests.length === 0 ? (
        <p className="text-muted-foreground text-center py-12">
          No test cases yet. Create one to get started.
        </p>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr className="text-left text-sm text-muted-foreground">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Score</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tests.map((test) => {
                const isRunning = runningIds.has(test.id);
                const runError = runErrors.get(test.id);
                const showDetails = !!runError || !!test.agentResponse;

                return (
                  <Fragment key={test.id}>
                    <tr className="text-sm">
                      <td className="px-4 py-3 font-medium">{test.name}</td>
                      <td className="px-4 py-3">{test.category}</td>
                      <td className="px-4 py-3">{statusBadge(test.status)}</td>
                      <td className="px-4 py-3">
                        {test.score == null ? "—" : test.score.toFixed(1)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(test.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRun(test.id)}
                          disabled={isRunning}
                          aria-label={`Run test ${test.name}`}
                        >
                          {isRunning ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                              Running…
                            </>
                          ) : (
                            "Run"
                          )}
                        </Button>
                      </td>
                    </tr>
                    {showDetails && (
                      <tr className="bg-muted/30 text-sm">
                        <td colSpan={6} className="px-4 py-3">
                          {runError ? (
                            <p className="text-destructive" role="alert">
                              {runError}
                            </p>
                          ) : (
                            <div>
                              <span className="text-muted-foreground font-medium mr-2">
                                Agent response:
                              </span>
                              <span>{test.agentResponse}</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
