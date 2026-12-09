import { useReducer } from "react";

// §9 useReducer: state transitions as a pure function of (state, action).
// The reducer is exported so it can be unit-tested with no React at all.
export const initialCart = { items: [], discount: 0 };

export function cartReducer(state, action) {
  switch (action.type) {
    case "add": {
      const existing = state.items.find(i => i.sku === action.item.sku);
      const items = existing
        ? state.items.map(i => (i.sku === action.item.sku ? { ...i, qty: i.qty + 1 } : i))
        : [...state.items, { ...action.item, qty: 1 }];
      return { ...state, items };
    }
    case "remove":
      return { ...state, items: state.items.filter(i => i.sku !== action.sku) };
    case "discount":
      return { ...state, discount: action.percent };
    case "clear":
      return initialCart;
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

export const cartTotal = state =>
  state.items.reduce((sum, i) => sum + i.price * i.qty, 0) * (1 - state.discount / 100);

const defaultCatalog = [
  { sku: "A", name: "Novel", price: 20 },
  { sku: "B", name: "Atlas", price: 50 },
];

export function Cart({ catalog = defaultCatalog }) {
  const [state, dispatch] = useReducer(cartReducer, initialCart);
  return (
    <div className="cart">
      {catalog.map(p => (
        <button key={p.sku} onClick={() => dispatch({ type: "add", item: p })}>Add {p.name}</button>
      ))}
      <ul>
        {state.items.map(i => (
          <li key={i.sku}>
            {i.name} × {i.qty}{" "}
            <button aria-label={`remove ${i.name}`} onClick={() => dispatch({ type: "remove", sku: i.sku })}>✕</button>
          </li>
        ))}
      </ul>
      <button onClick={() => dispatch({ type: "discount", percent: 10 })}>10% off</button>
      <button onClick={() => dispatch({ type: "clear" })}>clear</button>
      <strong data-testid="total">{` Total: $${cartTotal(state).toFixed(2)}`}</strong>
    </div>
  );
}
