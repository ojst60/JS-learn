import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { addTodo, removeTodo, selectFilter, selectTodoStats, selectVisibleTodos, setFilter, toggleTodo } from "../plain/todos.js";

// §7 react-redux hooks: useSelector subscribes to the store and re-renders this component
// when the selected value changes (compared with ===). useDispatch returns the store's dispatch.
export function TodoApp() {
  const todos = useSelector(selectVisibleTodos);
  const filter = useSelector(selectFilter);
  const stats = useSelector(selectTodoStats);
  const dispatch = useDispatch();
  const [text, setText] = useState("");          // local UI state stays local: not everything belongs in Redux

  function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    dispatch(addTodo(text.trim()));
    setText("");
  }

  return (
    <div className="todos">
      <form onSubmit={submit}>
        <input aria-label="New todo" value={text} onChange={e => setText(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      {["all", "active", "done"].map(f => (
        <button key={f} aria-pressed={filter === f} onClick={() => dispatch(setFilter(f))}>{f}</button>
      ))}
      <ul>
        {todos.map(t => (
          <li key={t.id} className={t.done ? "done" : undefined}>
            <label><input type="checkbox" checked={t.done} onChange={() => dispatch(toggleTodo(t.id))} /> {t.text}</label>
            <button aria-label={`remove ${t.text}`} onClick={() => dispatch(removeTodo(t.id))}>✕</button>
          </li>
        ))}
      </ul>
      <p className="stats">{stats.left} left / {stats.total} total</p>
    </div>
  );
}
