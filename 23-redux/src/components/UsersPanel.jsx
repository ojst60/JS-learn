import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchUsers, selectUsersError, selectUsersStatus, usersSelectors } from "../rtk/usersSlice.js";

// §8 Dispatching an async thunk from a component; rendering by status.
export function UsersPanel({ autoLoad = true }) {
  const users = useSelector(usersSelectors.selectAll);
  const status = useSelector(selectUsersStatus);
  const error = useSelector(selectUsersError);
  const dispatch = useDispatch();

  useEffect(() => {
    if (autoLoad && status === "idle") dispatch(fetchUsers());
  }, [autoLoad, status, dispatch]);

  return (
    <div className="users">
      <button onClick={() => dispatch(fetchUsers())}>reload users</button>
      {status === "loading" && <p role="status">Loading…</p>}
      {status === "error" && <p role="alert">Failed: {error}</p>}
      {status === "success" && (
        <ul>{users.map(u => <li key={u.id}>{u.name} <small>({u.role})</small></li>)}</ul>
      )}
    </div>
  );
}
