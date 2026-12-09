import { createAction, handleActions } from "redux-actions";

// §5 The redux-actions style used in older codebases:
// createAction(type, payloadCreator, metaCreator) + handleActions({ [TYPE]: { next, throw } }, initialState).
// This module mirrors a real ad-tags feature, including a production bug it once had
// (see the README), so you can see how it happened and how to model it better.

export const REQUEST_AD_TAGS = "adTags/request";
export const RECEIVE_AD_TAGS = "adTags/receive";

export const requestAdTags = createAction(REQUEST_AD_TAGS);

// FSA rule built into createAction: if the payload is an Error, the action gets `error: true`.
// The metaCreator receives the same arguments and attaches extra data without polluting the payload.
export const receiveAdTags = createAction(
  RECEIVE_AD_TAGS,
  payload => payload,                              // payloadCreator: pass through
  (payload, customerId) => ({ customerId })        // metaCreator
);

export const initialAdTags = {
  email: undefined, firstName: undefined, lastName: undefined,
  loading: false, loaded: false, error: false, errorMessage: undefined, customerId: undefined,
};

export const adTagsReducer = handleActions(
  {
    [REQUEST_AD_TAGS]: (state, { payload: customerId }) => ({ ...state, loading: true, error: false, customerId }),
    [RECEIVE_AD_TAGS]: {
      // `next` handles normal actions, `throw` handles ones with error: true
      next: (state, { payload, meta }) => ({
        ...state, ...payload, loading: false, loaded: true, error: false, customerId: meta.customerId,
      }),
      throw: (state, { payload, meta }) => ({
        ...state,
        // THE BUG: data fields overloaded as failure markers. Downstream code (the analytics pageContext event)
        // read these nulls as values and failed schema validation. Keep status separate from data.
        email: null, firstName: null, lastName: null,
        loading: false, loaded: true, error: true,
        errorMessage: payload.message,            // store a serializable message, not the Error object itself
        customerId: meta.customerId,
      }),
    },
  },
  initialAdTags
);

// Selectors
export const getAdTagsLoaded = state => state.adTags.loaded;
export const getAdTagsLoading = state => state.adTags.loading;
export const getAdTagsError = state => state.adTags.error;
export const getAdTagsCustomerId = state => state.adTags.customerId;

// Thunk with the extra argument ({ identity, api }) injected by the store, exactly like the real app.
export const getAdTags = () => async (dispatch, getState, { identity, api }) => {
  const state = getState();
  const currentCustomerId = identity.customer.customerId;     // identity SDK is the source of truth
  const cachedCustomerId = getAdTagsCustomerId(state);

  // Cached only if loaded/loading for THIS customer and not in an error state (so failures can be retried)
  const isCachedForCurrentUser =
    (getAdTagsLoaded(state) || getAdTagsLoading(state)) &&
    !getAdTagsError(state) &&
    cachedCustomerId === currentCustomerId;
  if (isCachedForCurrentUser) return null;

  if (!currentCustomerId) {
    // Silent failure path from the real bug: no network call, straight to the error branch
    dispatch(requestAdTags(currentCustomerId));
    return dispatch(receiveAdTags(new Error("Missing customerId"), currentCustomerId));
  }

  dispatch(requestAdTags(currentCustomerId));
  try {
    const response = await api.getAdTags(currentCustomerId);
    return dispatch(receiveAdTags(response, currentCustomerId));
  } catch (err) {
    return dispatch(receiveAdTags(err, currentCustomerId));
  }
};

// A better model for the same feature: status is explicit, data is only present on success.
export function betterReducer(state = { status: "idle", data: undefined, error: undefined, customerId: undefined }, action) {
  switch (action.type) {
    case REQUEST_AD_TAGS:
      return { status: "loading", data: undefined, error: undefined, customerId: action.payload };
    case RECEIVE_AD_TAGS:
      return action.error
        ? { status: "error", data: undefined, error: action.payload.message, customerId: action.meta.customerId }
        : { status: "success", data: action.payload, error: undefined, customerId: action.meta.customerId };
    default:
      return state;
  }
}
