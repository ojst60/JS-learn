import { useState } from "react";

// §5 State with useState. Each render is a snapshot: `count` never changes
// during a render; calling setCount schedules a NEW render with a new value.
export function Counter({ initial = 0, step = 1 }) {
  const [count, setCount] = useState(initial);

  const increment = () => setCount(c => c + step);          // functional update: safe when based on previous state
  const incrementTwice = () => {
    setCount(c => c + step);                                 // both apply: updates are queued and batched
    setCount(c => c + step);
  };
  const incrementTwiceWrong = () => {
    setCount(count + step);                                  // both read the SAME snapshot → only +step total
    setCount(count + step);
  };

  const parity = count % 2 === 0 ? "even" : "odd";          // derived during render: never store what you can compute

  return (
    <div className="counter">
      <output data-testid="count">{count}</output>
      <button onClick={increment}>+{step}</button>
      <button onClick={incrementTwice}>+{step * 2} (functional)</button>
      <button onClick={incrementTwiceWrong}>+{step * 2}? (stale)</button>
      <button onClick={() => setCount(initial)}>reset</button>
      <small className="hint"> {parity}</small>
    </div>
  );
}
