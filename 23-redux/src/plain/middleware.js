// §4 Middleware: functions that sit between dispatch(action) and the reducer.
// Each receives { getState, dispatch }, then `next` (the next middleware or the real dispatch), then the action.

export const logger = ({ getState }) => next => action => {
  const before = getState();
  const result = next(action);
  logger.entries.push({ type: action.type, before, after: getState() });
  return result;
};
logger.entries = [];

// redux-thunk, in full. If the "action" is a function, call it with dispatch/getState/extra instead of reducing it.
export const createThunkMiddleware = extraArgument => ({ dispatch, getState }) => next => action =>
  typeof action === "function" ? action(dispatch, getState, extraArgument) : next(action);

// Report errors thrown by reducers/middleware downstream
export const crashReporter = report => () => next => action => {
  try {
    return next(action);
  } catch (err) {
    report(err, action);
    throw err;
  }
};

// Turn a promise-returning function into request/success/failure actions (the pattern createAsyncThunk automates)
export const asyncActions = type => ({
  request: payload => ({ type: `${type}/request`, payload }),
  success: payload => ({ type: `${type}/success`, payload }),
  failure: error => ({ type: `${type}/failure`, payload: { message: error.message }, error: true }),
});
