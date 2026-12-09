// §3 Redux's core is tiny. This is a working createStore + applyMiddleware in ~40 lines,
// written to demystify the real ones. Everything else in Redux is convention on top of this.

export function createMiniStore(reducer, preloadedState, enhancer) {
  if (enhancer) return enhancer(createMiniStore)(reducer, preloadedState);   // enhancers wrap the store factory

  let state = preloadedState;
  const listeners = new Set();

  const getState = () => state;

  const dispatch = action => {
    if (typeof action !== "object" || action === null || typeof action.type !== "string") {
      throw new Error("Actions must be plain objects with a string `type`. Use middleware for functions/promises.");
    }
    state = reducer(state, action);               // the ONLY place state changes
    listeners.forEach(listener => listener());    // notify subscribers (react-redux subscribes here)
    return action;
  };

  const subscribe = listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);      // unsubscribe
  };

  dispatch({ type: "@@INIT" });                   // populates initial state from each reducer's default
  return { getState, dispatch, subscribe };
}

// Middleware signature: store => next => action => result
export function applyMiniMiddleware(...middlewares) {
  return createStore => (reducer, preloadedState) => {
    const store = createStore(reducer, preloadedState);
    let dispatch = () => { throw new Error("Dispatching while constructing your middleware is not allowed."); };
    const api = { getState: store.getState, dispatch: (action, ...rest) => dispatch(action, ...rest) };
    const chain = middlewares.map(mw => mw(api));
    dispatch = chain.reduceRight((next, mw) => mw(next), store.dispatch);   // compose: first middleware runs first
    return { ...store, dispatch };
  };
}

export function combineMiniReducers(reducers) {
  return (state = {}, action) => {
    let changed = false;
    const next = {};
    for (const [key, reducer] of Object.entries(reducers)) {
      next[key] = reducer(state[key], action);
      changed ||= next[key] !== state[key];
    }
    return changed ? next : state;                // keep the same reference when nothing changed
  };
}
