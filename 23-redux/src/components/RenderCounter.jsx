import { shallowEqual, useSelector } from "react-redux";

export const renderCounts = { naive: 0, shallow: 0, primitive: 0 };

// §7 useSelector re-renders when the selected value is !== the previous one.
// Returning a NEW object every time means re-rendering on EVERY store change.
export function NaiveSubscriber() {
  renderCounts.naive++;
  const view = useSelector(state => ({ count: state.todos.items.length }));   // new object each call → always "changed"
  return <span>naive: {view.count}</span>;
}

// Fix 1: compare with shallowEqual
export function ShallowSubscriber() {
  renderCounts.shallow++;
  const view = useSelector(state => ({ count: state.todos.items.length }), shallowEqual);
  return <span>shallowEqual: {view.count}</span>;
}

// Fix 2 (best): select primitives or memoized values
export function PrimitiveSubscriber() {
  renderCounts.primitive++;
  const count = useSelector(state => state.todos.items.length);
  return <span>primitive: {count}</span>;
}
