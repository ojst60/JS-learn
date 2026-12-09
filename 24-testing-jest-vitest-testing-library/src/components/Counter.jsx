import { useState } from "react";
import { useCounter } from "../hooks/useCounter.js";

export function Counter({ initial = 0 }) {
  // Keep the raw input text in state so the user can clear the field while typing; derive the
  // number from it. Storing the parsed number directly makes the field snap back to 1 on clear,
  // which the first version of Counter.test.jsx caught ("15" instead of "5").
  const [stepInput, setStepInput] = useState("1");
  const step = Math.max(1, Number(stepInput) || 1);
  const { count, increment, decrement, reset } = useCounter(initial, step);
  return (
    <div>
      <p>{`Count: ${count}`}</p>
      <label>
        Step
        <input type="number" value={stepInput} min={1} onChange={e => setStepInput(e.target.value)} />
      </label>
      <button onClick={increment}>Increment</button>
      <button onClick={decrement} disabled={count === 0}>Decrement</button>
      <button onClick={reset}>Reset</button>
    </div>
  );
}
