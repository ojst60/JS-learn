import { useRef, useState } from "react";
import PropTypes from "prop-types";

// §5 Forms, controlled inputs, lists and keys, immutable updates, lifting state up.
export function TodoList({ initialTodos = [] }) {
  const [todos, setTodos] = useState(initialTodos);
  const [text, setText] = useState("");                        // controlled input: React owns the value
  const [filter, setFilter] = useState("all");
  const nextId = useRef(Math.max(0, ...initialTodos.map(t => t.id)) + 1);   // mutable value that survives renders

  function add(event) {
    event.preventDefault();                                     // no page reload
    const trimmed = text.trim();
    if (!trimmed) return;
    setTodos(list => [...list, { id: nextId.current++, text: trimmed, done: false }]);   // new array, never push
    setText("");
  }
  const toggle = id => setTodos(list => list.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = id => setTodos(list => list.filter(t => t.id !== id));

  const visible = todos.filter(t => filter === "all" || (filter === "done") === t.done);
  const left = todos.filter(t => !t.done).length;

  return (
    <div className="todos">
      <form onSubmit={add}>
        <input aria-label="New todo" value={text} onChange={e => setText(e.target.value)} placeholder="Add a todo" />
        <button type="submit">Add</button>
      </form>
      <div role="group" aria-label="filter">
        {["all", "active", "done"].map(f => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>
      <ul>
        {visible.map(todo => (
          <TodoItem key={todo.id} todo={todo} onToggle={toggle} onRemove={remove} />   // key = stable identity, never the index
        ))}
      </ul>
      <p className="summary">{`${left} left`}</p>   {/* one expression: `{left} left` would SSR as "0<!-- --> left" */}
    </div>
  );
}

// Child receives data + callbacks; state lives in the parent ("lifting state up")
function TodoItem({ todo, onToggle, onRemove }) {
  return (
    <li className={todo.done ? "done" : undefined}>
      <label>
        <input type="checkbox" checked={todo.done} onChange={() => onToggle(todo.id)} /> {todo.text}
      </label>
      <button aria-label={`remove ${todo.text}`} onClick={() => onRemove(todo.id)}>✕</button>
    </li>
  );
}

const todoShape = PropTypes.shape({
  id: PropTypes.number.isRequired,
  text: PropTypes.string.isRequired,
  done: PropTypes.bool,
});
TodoList.propTypes = { initialTodos: PropTypes.arrayOf(todoShape) };
TodoItem.propTypes = { todo: todoShape.isRequired, onToggle: PropTypes.func.isRequired, onRemove: PropTypes.func.isRequired };
