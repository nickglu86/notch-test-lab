import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { usePolicy } from "./use-policy";
import { ApiError, getPolicy } from "@/lib/api";
import type { Policy } from "@/types";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    getPolicy: vi.fn(),
  };
});

const mockedGetPolicy = vi.mocked(getPolicy);

const fakePolicy: Policy = {
  id: "pol-1",
  name: "Refund Handler",
  description: "Handles refunds",
  status: "active",
  categories: [{ id: "c1", label: "Billing" }],
  updatedAt: "2026-02-28T14:30:00.000Z",
  createdAt: "2026-01-15T08:00:00.000Z",
};

describe("usePolicy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts loading and resolves to the policy", async () => {
    mockedGetPolicy.mockResolvedValueOnce(fakePolicy);

    const { result } = renderHook(() => usePolicy("pol-1"));

    expect(result.current.loading).toBe(true);
    expect(result.current.policy).toBeNull();
    expect(result.current.error).toBeNull();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.policy).toEqual(fakePolicy);
    expect(result.current.error).toBeNull();
  });

  it("surfaces ApiError messages on failure", async () => {
    mockedGetPolicy.mockRejectedValueOnce(new ApiError("Not found", 404));

    const { result } = renderHook(() => usePolicy("pol-missing"));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe("Not found");
    expect(result.current.policy).toBeNull();
  });

  it("does not fetch when id is undefined", () => {
    const { result } = renderHook(() => usePolicy(undefined));

    expect(result.current.loading).toBe(false);
    expect(mockedGetPolicy).not.toHaveBeenCalled();
  });
});
