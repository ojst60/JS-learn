const list = document.getElementById("list");
const status = document.getElementById("status");
const error = document.getElementById("error");
const form = document.getElementById("add-form");
const input = document.getElementById("new-todo");
let todos = [];
let filter = "all";

async function api(path, options) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.status === 204 ? null : res.json();
}

function render() {
  error.hidden = true;
  const visible = todos.filter(t => filter === "all" || (filter === "done") === t.done);
  list.replaceChildren(...visible.map(t => {
    const li = document.createElement("li");
    li.className = t.done ? "done" : "";
    li.dataset.id = t.id;
    const id = `todo-${t.id}`;
    li.innerHTML = `<input type="checkbox" id="${id}" ${t.done ? "checked" : ""}><label for="${id}"></label><button aria-label="Delete ${escapeAttr(t.text)}">✕</button>`;
    li.querySelector("label").textContent = t.text;
    li.querySelector("input").addEventListener("change", () => toggle(t));
    li.querySelector("button").addEventListener("click", () => remove(t));
    return li;
  }));
  const left = todos.filter(t => !t.done).length;
  status.textContent = `${left} item${left === 1 ? "" : "s"} left`;
}

const escapeAttr = s => s.replace(/"/g, "&quot;");

async function load() {
  try {
    todos = await api("/api/todos");
    render();
  } catch (err) {
    error.textContent = `Could not load todos: ${err.message}`;
    error.hidden = false;
  }
}

async function toggle(todo) {
  const updated = await api(`/api/todos/${todo.id}`, { method: "PATCH", body: JSON.stringify({ done: !todo.done }) });
  todos = todos.map(t => (t.id === updated.id ? updated : t));
  render();
}

async function remove(todo) {
  await api(`/api/todos/${todo.id}`, { method: "DELETE" });
  todos = todos.filter(t => t.id !== todo.id);
  render();
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  try {
    const created = await api("/api/todos", { method: "POST", body: JSON.stringify({ text }) });
    todos.push(created);
    input.value = "";
    render();
  } catch (err) {
    error.textContent = `Could not add todo: ${err.message}`;
    error.hidden = false;
  }
});

document.querySelectorAll("[data-filter]").forEach(btn => {
  btn.addEventListener("click", () => {
    filter = btn.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    render();
  });
});

load();
