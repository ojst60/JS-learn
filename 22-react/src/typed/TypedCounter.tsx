import { useState, type ChangeEvent, type ReactNode } from "react";

// §20 TypeScript replaces PropTypes: the interface IS the contract, checked at compile time.
interface TypedCounterProps {
  label: string;
  initial?: number;
  onChange?: (value: number) => void;
  children?: ReactNode;
}

export function TypedCounter({ label, initial = 0, onChange, children }: TypedCounterProps) {
  const [value, setValue] = useState<number>(initial);

  const update = (next: number): void => {
    setValue(next);
    onChange?.(next);
  };

  const handleInput = (event: ChangeEvent<HTMLInputElement>): void => update(Number(event.target.value));

  return (
    <div className="typed-counter">
      <label>
        {label} <input type="number" value={value} onChange={handleInput} />
      </label>
      <button onClick={() => update(value + 1)}>+1</button>
      {children}
    </div>
  );
}

// A generic component: the item type flows from `items` to `renderItem`
interface ListProps<T> {
  items: readonly T[];
  renderItem: (item: T) => ReactNode;
  keyOf: (item: T) => string | number;
}
export function List<T>({ items, renderItem, keyOf }: ListProps<T>) {
  return <ul>{items.map(item => <li key={keyOf(item)}>{renderItem(item)}</li>)}</ul>;
}
