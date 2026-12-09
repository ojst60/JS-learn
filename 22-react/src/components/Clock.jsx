import { useEffect, useState } from "react";

// Exposed so the checks can PROVE the cleanup ran (never do this in real code).
export const effectLog = { mounted: 0, cleaned: 0 };

// §6 useEffect: synchronise with something outside React (a timer here).
// The function you return is the cleanup; it runs before the next effect and on unmount.
export function Clock({ tickMs = 1000 }) {
  const [now, setNow] = useState(() => new Date());           // lazy initial state: computed once

  useEffect(() => {
    effectLog.mounted++;
    const id = setInterval(() => setNow(new Date()), tickMs);
    return () => {
      clearInterval(id);
      effectLog.cleaned++;
    };
  }, [tickMs]);                                               // re-run only if tickMs changes

  return <time dateTime={now.toISOString()}>{now.toLocaleTimeString()}</time>;
}
