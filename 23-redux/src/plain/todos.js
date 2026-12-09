import { combineReducers } from "redux";
import { createSelector } from "reselect";

// §2 Hand-written Redux: action types, action creators, reducers, selectors.
// Verbose on purpose: this is what createSlice generates for you (see ../rtk).

// Action types: namespaced strings
export const ADD_TODO = "todos/add";
export const TOGGLE_TODO = "todos/toggle";
export const REMOVE_TODO = "todos/remove";
export const SET_FILTER = "todos/setFilter";

// Action creators: functions returning plain objects (Flux Standard Action shape: type, payload, meta?, error?)
let nextId = 1;
export const addTodo = text => ({ type: ADD_TODO, payload: { id: nextId++, text, done: false } });
export const toggleTodo = id => ({ type: TOGGLE_TODO, payload: id });
export const removeTodo = id => ({ type: REMOVE_TODO, payload: id });
export const setFilter = filter => ({ type: SET_FILTER, payload: filter });
export const resetTodoIds = () => { nextId = 1; };   // for tests

// Reducers: (state, action) => newState. Pure. Never mutate. Return the same reference when unchanged.
function itemsReducer(state = [], action) {
  switch (action.type) {
    case ADD_TODO:
      return [...state, action.payload];
    case TOGGLE_TODO:
      return state.map(t => (t.id === action.payload ? { ...t, done: !t.done } : t));
    case REMOVE_TODO:
      return state.filter(t => t.id !== action.payload);
    default:
      return state;
  }
}

function filterReducer(state = "all", action) {
  return action.type === SET_FILTER ? action.payload : state;
}

export const todosReducer = combineReducers({ items: itemsReducer, filter: filterReducer });

// Selectors: the ONLY way components should read state. They hide the shape and can be memoized.
export const selectTodos = state => state.todos.items;
export const selectFilter = state => state.todos.filter;

// reselect: recomputes only when an input selector's result changes (reference equality)
export const selectVisibleTodos = createSelector([selectTodos, selectFilter], (items, filter) =>
  items.filter(t => filter === "all" || (filter === "done") === t.done)
);

export const selectTodoStats = createSelector([selectTodos], items => ({
  total: items.length,
  done: items.filter(t => t.done).length,
  left: items.filter(t => !t.done).length,
}));
