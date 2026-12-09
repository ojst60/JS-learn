import { fontSizeBumped, selectPrefs, themeSet, useAppDispatch, useAppSelector } from "../rtk/typed.ts";

// Uses the typed hooks and slice from typed.ts (TypeScript), consumed from JSX.
export function PrefsPanel() {
  const prefs = useAppSelector(selectPrefs);
  const dispatch = useAppDispatch();
  return (
    <div className={`prefs ${prefs.theme}`} style={{ fontSize: prefs.fontSize }}>
      theme {prefs.theme}, font {prefs.fontSize}px{" "}
      <button onClick={() => dispatch(themeSet(prefs.theme === "light" ? "dark" : "light"))}>toggle theme</button>
      <button onClick={() => dispatch(fontSizeBumped(2))}>bigger</button>
    </div>
  );
}
