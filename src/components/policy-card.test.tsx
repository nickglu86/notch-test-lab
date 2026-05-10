import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PolicyCard } from "./policy-card";
import type { Policy } from "@/types";

const buildPolicy = (overrides: Partial<Policy> = {}): Policy => ({
  id: "pol-1",
  name: "Refund Handler",
  description: "Handles refund requests",
  status: "active",
  categories: [
    { id: "c1", label: "Billing" },
    { id: "c2", label: "Refunds" },
  ],
  updatedAt: "2026-02-28T14:30:00.000Z",
  createdAt: "2026-01-15T08:00:00.000Z",
  ...overrides,
});

describe("PolicyCard", () => {
  it("renders the policy name, description, and status", () => {
    render(<PolicyCard policy={buildPolicy()} />);

    expect(screen.getByText("Refund Handler")).toBeInTheDocument();
    expect(screen.getByText("Handles refund requests")).toBeInTheDocument();
    expect(screen.getByText("active")).toBeInTheDocument();
  });

  it("renders one badge per category", () => {
    render(<PolicyCard policy={buildPolicy()} />);

    expect(screen.getByText("Billing")).toBeInTheDocument();
    expect(screen.getByText("Refunds")).toBeInTheDocument();
  });

  it("renders the draft status when the policy is draft", () => {
    render(<PolicyCard policy={buildPolicy({ status: "draft" })} />);

    expect(screen.getByText("draft")).toBeInTheDocument();
  });

  it("handles a policy with no categories", () => {
    render(<PolicyCard policy={buildPolicy({ categories: [] })} />);

    expect(screen.getByText("Refund Handler")).toBeInTheDocument();
  });
});
