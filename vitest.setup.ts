import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// RTL auto-cleanup is only wired up when `globals: true`. With named imports
// (our setup), we have to register it manually.
afterEach(() => {
  cleanup();
});
