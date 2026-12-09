import { forwardRef, useImperativeHandle, useRef } from "react";

// §7 Refs. forwardRef lets a parent reach INTO a child; useImperativeHandle limits what it can reach.
export const FancyInput = forwardRef(function FancyInput({ label }, ref) {
  const inputRef = useRef(null);
  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    clear: () => { if (inputRef.current) inputRef.current.value = ""; },
  }), []);
  return (
    <label>
      {label} <input ref={inputRef} placeholder="uncontrolled: DOM owns the value" />
    </label>
  );
});

export function FocusDemo() {
  const handle = useRef(null);
  return (
    <div>
      <FancyInput ref={handle} label="Name" />
      <button onClick={() => handle.current?.focus()}>focus</button>
      <button onClick={() => handle.current?.clear()}>clear</button>
    </div>
  );
}
