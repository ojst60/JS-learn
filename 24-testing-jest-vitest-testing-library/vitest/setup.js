import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";   // the same matchers, registered on Vitest's expect

// Testing Library unmounts rendered trees after each test only if it finds a GLOBAL `afterEach` when it is
// imported. With `globals: false` (this config) there is none, so without this line every render stays in
// document.body for the rest of the file (README §16.5 shows the leak).
afterEach(cleanup);

globalThis.APP = { version: "test" };
