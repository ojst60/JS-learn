import { Provider } from "react-redux";
import { TodoApp } from "./components/TodoApp.jsx";
import { CartPanel } from "./components/CartPanel.jsx";
import { UsersPanel } from "./components/UsersPanel.jsx";
import { LegacyStatsBar } from "./components/LegacyConnected.jsx";
import { NaiveSubscriber, PrimitiveSubscriber, ShallowSubscriber, renderCounts } from "./components/RenderCounter.jsx";
import { PrefsPanel } from "./components/PrefsPanel.jsx";

function Section({ title, children }) {
  return <section><h2>{title}</h2>{children}</section>;
}

function RenderCounts() {
  return (
    <p className="counts">
      renders → naive {renderCounts.naive} · shallowEqual {renderCounts.shallow} · primitive {renderCounts.primitive}
      <br /><small>Add a cart item (unrelated to todos) and watch which counters move. Open Redux DevTools too.</small>
    </p>
  );
}

// §7 Provider makes the store available to every hook/connect below it. One per app.
export function App({ store }) {
  return (
    <Provider store={store}>
      <h1>23. Redux demo</h1>
      <Section title="§2/§7 Hand-written reducer + hooks"><TodoApp /></Section>
      <Section title="§7 connect() (legacy)"><LegacyStatsBar label="Open" /></Section>
      <Section title="§7 useSelector equality">
        <NaiveSubscriber /> · <ShallowSubscriber /> · <PrimitiveSubscriber />
        <RenderCounts />
      </Section>
      <Section title="§8 createSlice + createSelector"><CartPanel /></Section>
      <Section title="§8 createAsyncThunk + entity adapter"><UsersPanel /></Section>
      <Section title="§11 Typed slice and hooks (TypeScript)"><PrefsPanel /></Section>
    </Provider>
  );
}
