import { HashRouter } from "react-router-dom";
import { Greeting } from "./components/Greeting.jsx";
import { Counter } from "./components/Counter.jsx";
import { TodoList } from "./components/TodoList.jsx";
import { Clock } from "./components/Clock.jsx";
import { UserLoader } from "./components/UserLoader.jsx";
import { ThemeProvider, ThemedBox } from "./components/ThemeContext.jsx";
import { Cart } from "./components/Cart.jsx";
import { FocusDemo } from "./components/FancyInput.jsx";
import { ExpensiveList } from "./components/ExpensiveList.jsx";
import { BombDemo, ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { ModalDemo } from "./components/Modal.jsx";
import { LazyDemo } from "./components/LazyChart.jsx";
import { AppRoutes } from "./components/AppRoutes.jsx";
import { TypedCounter, List } from "./typed/TypedCounter.tsx";
import { exercises } from "./exercises.jsx";

function Section({ id, title, children }) {
  return (
    <section id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <h1>22. React demo</h1>
        <p>Open DevTools: PropTypes warnings, StrictMode double-effects, and React DevTools all show here.</p>

        <Section id="props" title="§4 Props and PropTypes">
          <Greeting name="Ada" excited>welcome back</Greeting>
          <Greeting name="Linus" />
          {/* Wrong prop type on purpose → console warning in development */}
          <Greeting name={42} />
        </Section>

        <Section id="state" title="§5 State"><Counter initial={0} step={2} /></Section>
        <Section id="forms" title="§5 Forms, lists, keys"><TodoList initialTodos={[{ id: 1, text: "Read README", done: true }]} /></Section>
        <Section id="effects" title="§6 Effects"><Clock /> <UserLoader /></Section>
        <Section id="context" title="§8 Context"><ThemedBox /></Section>
        <Section id="reducer" title="§9 useReducer"><Cart /></Section>
        <Section id="refs" title="§7 Refs"><FocusDemo /></Section>
        <Section id="perf" title="§11 memo / useMemo / useCallback"><ExpensiveList /></Section>
        <Section id="errors" title="§12 Error boundary"><BombDemo /></Section>
        <Section id="portal" title="§13 Portal"><ModalDemo /></Section>
        <Section id="lazy" title="§11 lazy + Suspense"><LazyDemo /></Section>
        <Section id="router" title="§15 react-router">
          <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><AppRoutes /></HashRouter>
        </Section>
        <Section id="typed" title="§20 TypeScript components">
          <TypedCounter label="Typed" initial={5} />
          <List items={["a", "b"]} keyOf={s => s} renderItem={s => <em>{s}</em>} />
        </Section>

        <Section id="exercises" title="Exercises (src/exercises.jsx)">
          {exercises.map(([title, Component]) => (
            <div key={title} className="exercise">
              <h3>{title}</h3>
              <ErrorBoundary><Component /></ErrorBoundary>
            </div>
          ))}
        </Section>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
