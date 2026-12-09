// =====================================================================
// 22. REACT — exercises
// Each exercise is a component. Replace the TODO bodies. They render in the
// "Exercises" section of the demo page (npm run serve) so you can see them.
// Full descriptions in README.md §24.
// =====================================================================
import { useState } from "react";

const Todo = ({ n }) => <p className="todo">Exercise {n}: TODO</p>;

// ===================== BEGINNER =====================

// 1. <Hello name="…" /> that renders "Hello, name!" and a default when name is missing. Add PropTypes.
export function Hello() { return <Todo n={1} />; }

// 2. <Toggle /> with a button that switches between "ON" and "OFF" (useState).
export function Toggle() { return <Todo n={2} />; }

// 3. <TemperatureInput /> controlled input in °C showing the °F conversion live.
export function TemperatureInput() { return <Todo n={3} />; }

// 4. <FruitList fruits={[…]} /> rendering an <ul> with proper keys and an "empty" message.
export function FruitList() { return <Todo n={4} />; }

// 5. <Accordion sections={[{ title, body }]} /> where only one section is open at a time.
export function Accordion() { return <Todo n={5} />; }

// 6. <Stopwatch /> with start/stop/reset using useEffect + setInterval and correct cleanup.
export function Stopwatch() { return <Todo n={6} />; }

// 7. <CharacterCount max={20} /> textarea with remaining characters and a warning style past the limit.
export function CharacterCount() { return <Todo n={7} />; }

// ===================== INTERMEDIATE =====================

// 8. <SearchUsers /> using useFetch + useDebounce: filter ./data.json by name as you type.
export function SearchUsers() { return <Todo n={8} />; }

// 9. <ThemeSwitcher /> using the ThemeContext from components, plus a nested component three levels deep that reads it.
export function ThemeSwitcher() { return <Todo n={9} />; }

// 10. <Wizard /> multi-step form (3 steps) with useReducer: next/back/update field/submit; show a summary at the end.
export function Wizard() { return <Todo n={10} />; }

// 11. <AutoFocusForm /> with useRef focusing the first invalid field on submit.
export function AutoFocusForm() { return <Todo n={11} />; }

// 12. <Paginated items={…} pageSize={5} /> with useMemo for the current page and stable callbacks.
export function Paginated() { return <Todo n={12} />; }

// 13. <SafeWidget /> wrapping a component that throws on the 3rd click in an ErrorBoundary with a retry.
export function SafeWidget() { return <Todo n={13} />; }

// 14. <Tooltip text="…"> rendering into a portal, positioned next to its child on hover/focus.
export function Tooltip() { return <Todo n={14} />; }

// 15. useLocalStorage-backed <Preferences /> (name + colour) that survive reload.
export function Preferences() { return <Todo n={15} />; }

// ===================== ADVANCED =====================

// 16. <DataTable rows columns /> with sortable headers, memoized sorting, and a memo()ized Row;
//     prove with a render counter that unrelated state changes don't re-render rows.
export function DataTable() { return <Todo n={16} />; }

// 17. useUndo(initial) hook returning [state, set, undo, redo, canUndo, canRedo]; use it in a <Sketch /> of coloured cells.
export function Sketch() { return <Todo n={17} />; }

// 18. <InfiniteList /> loading pages from a fake async source with IntersectionObserver in a useEffect.
export function InfiniteList() { return <Todo n={18} />; }

// 19. <RoutedProducts /> with react-router: /products, /products/:id, a 404, and a search param filter.
export function RoutedProducts() { return <Todo n={19} />; }

// 20. Convert <Cart /> to TypeScript in src/typed/TypedCart.tsx with a discriminated Action union; keep npm run check:types green.
export function TypedCartPlaceholder() { return <Todo n={20} />; }

// 21. <LazyTabs /> where each tab's content is a lazy() component with its own chunk; show the chunk requests in Network.
export function LazyTabs() { return <Todo n={21} />; }

// 22. Build a tiny useStore(selector) over a module-level store with subscribe/getSnapshot via useSyncExternalStore.
export function ExternalStoreDemo() { return <Todo n={22} />; }

export const exercises = [
  ["1 Hello", Hello], ["2 Toggle", Toggle], ["3 TemperatureInput", TemperatureInput], ["4 FruitList", FruitList],
  ["5 Accordion", Accordion], ["6 Stopwatch", Stopwatch], ["7 CharacterCount", CharacterCount],
  ["8 SearchUsers", SearchUsers], ["9 ThemeSwitcher", ThemeSwitcher], ["10 Wizard", Wizard], ["11 AutoFocusForm", AutoFocusForm],
  ["12 Paginated", Paginated], ["13 SafeWidget", SafeWidget], ["14 Tooltip", Tooltip], ["15 Preferences", Preferences],
  ["16 DataTable", DataTable], ["17 Sketch", Sketch], ["18 InfiniteList", InfiniteList], ["19 RoutedProducts", RoutedProducts],
  ["20 TypedCart", TypedCartPlaceholder], ["21 LazyTabs", LazyTabs], ["22 ExternalStore", ExternalStoreDemo],
];

void useState;   // imported for your convenience
