// Runs before every Jest test file (setupFilesAfterEnv).
require("@testing-library/jest-dom");     // adds toBeInTheDocument, toHaveTextContent, toBeDisabled, …

// Globals the app expects (apps declare `globals: { APP: {...} }` the same way)
globalThis.APP = { version: "test" };
