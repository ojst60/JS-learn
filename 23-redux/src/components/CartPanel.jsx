import { useDispatch, useSelector } from "react-redux";
import { cartCleared, discountApplied, itemAdded, itemRemoved, selectCartCount, selectCartItems, selectCartTotal } from "../rtk/cartSlice.js";

const catalog = [
  { sku: "A", name: "Novel", price: 20 },
  { sku: "B", name: "Atlas", price: 50 },
];

export function CartPanel() {
  const items = useSelector(selectCartItems);
  const total = useSelector(selectCartTotal);
  const count = useSelector(selectCartCount);
  const dispatch = useDispatch();
  return (
    <div className="cart">
      {catalog.map(p => <button key={p.sku} onClick={() => dispatch(itemAdded(p))}>Add {p.name}</button>)}
      <button onClick={() => dispatch(discountApplied(10))}>10% off</button>
      <button onClick={() => dispatch(cartCleared())}>clear</button>
      <ul>
        {items.map(i => (
          <li key={i.sku}>{i.name} × {i.qty} <button aria-label={`remove ${i.name}`} onClick={() => dispatch(itemRemoved(i.sku))}>✕</button></li>
        ))}
      </ul>
      <strong data-testid="total">{count} items, total ${total.toFixed(2)}</strong>
    </div>
  );
}
