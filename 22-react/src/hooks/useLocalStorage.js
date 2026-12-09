import { useEffect, useState } from "react";

// §10 useState that persists. Reads once (lazy initializer), writes on change.
export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      return raw === null || raw === undefined ? initialValue : JSON.parse(raw);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      globalThis.localStorage?.setItem(key, JSON.stringify(value));
    } catch {
      /* quota / private mode: ignore */
    }
  }, [key, value]);

  return [value, setValue];
}
