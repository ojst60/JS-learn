import { createContext, useContext, useMemo, useState } from "react";

// §8 Context: pass a value to any descendant without threading props through every level.
const ThemeContext = createContext(null);

export function ThemeProvider({ initial = "light", children }) {
  const [theme, setTheme] = useState(initial);
  // useMemo keeps the SAME object between renders unless theme changes, so consumers don't re-render needlessly
  const value = useMemo(
    () => ({ theme, toggle: () => setTheme(t => (t === "light" ? "dark" : "light")) }),
    [theme]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// A custom hook wrapping useContext gives a clear error when the provider is missing
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}

export function ThemedBox() {
  const { theme, toggle } = useTheme();
  return (
    <div className={`box ${theme}`} data-theme={theme}>
      Theme: <strong>{theme}</strong> <button onClick={toggle}>toggle theme</button>
    </div>
  );
}
