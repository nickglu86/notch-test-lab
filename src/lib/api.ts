import type {
  Policy,
  PolicyListResponse,
  TestCase,
  TestCaseResponse,
  TestStatus,
} from "@/types";

const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message = body?.error ?? `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return res.json();
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// API returns status in lowercase ("passed"); the type uses uppercase. Normalize at the boundary.
function normalizeTestCase(test: TestCase): TestCase {
  return {
    ...test,
    status: (test.status as string).toUpperCase() as TestStatus,
  };
}

export async function getPolicies(signal?: AbortSignal) {
  const data = await request<PolicyListResponse>("/policies", { signal });
  return data.items;
}

export async function getPolicy(id: string, signal?: AbortSignal) {
  return request<Policy>(`/policies/${id}`, { signal });
}

/**
 * Fetches test cases for a policy.
 * Server returns { items: TestCase[] } — statuses arrive lowercase and are normalized here.
 */
export async function getTestCases(
  policyId: string,
  signal?: AbortSignal
): Promise<TestCase[]> {
  const data = await request<TestCaseResponse>(
    `/policies/${policyId}/tests`,
    { signal }
  );
  return data.items.map(normalizeTestCase);
}

export async function createTestCase(
  policyId: string,
  payload: {
    name: string;
    category: string;
    prompt: string;
    expectedSentiment: string;
    expectedKeywords: string[];
  }
): Promise<TestCase> {
  const data = await request<{ data: { test: TestCase } }>(
    `/policies/${policyId}/tests`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );
  return normalizeTestCase(data.data.test);
}

export async function runTestCase(
  policyId: string,
  testId: string,
  signal?: AbortSignal
): Promise<TestCase> {
  const data = await request<TestCase>(
    `/policies/${policyId}/tests/${testId}/run`,
    {
      method: "POST",
      signal,
    }
  );
  return normalizeTestCase(data);
}
