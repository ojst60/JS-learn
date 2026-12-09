import { useEffect, useState } from "react";

// Defined OUTSIDE the hook so its identity is stable. A default `fetchImpl = (...a) => fetch(...a)`
// inline in the parameter list would be a new function every render → effect re-runs forever.
const defaultFetch = (...args) => globalThis.fetch(...args);

// §10 A custom hook: state + effect + cleanup, reusable by any component.
// Returns a discriminated union: { status: "idle" | "loading" | "success" | "error", data?, error? }
export function useFetch(url, { fetchImpl = defaultFetch } = {}) {
  const [state, setState] = useState({ status: "idle" });

  useEffect(() => {
    if (!url) return undefined;
    const controller = new AbortController();
    setState({ status: "loading" });

    fetchImpl(url, { signal: controller.signal })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => setState({ status: "success", data }))
      .catch(error => {
        if (error.name !== "AbortError") setState({ status: "error", error });   // ignore our own cancellation
      });

    return () => controller.abort();          // cleanup: cancels the request if url changes or component unmounts
  }, [url, fetchImpl]);

  return state;
}
