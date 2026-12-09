import { useEffect, useState } from "react";

// §10 Returns `value`, but only after it has stopped changing for `delayMs`.
export function useDebounce(value, delayMs = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);           // a new value cancels the pending update
  }, [value, delayMs]);
  return debounced;
}
