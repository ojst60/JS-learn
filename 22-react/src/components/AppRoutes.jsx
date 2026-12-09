import { Link, NavLink, Outlet, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";

// §15 react-router v6: nested routes, params, navigation, search params.
// The router itself (BrowserRouter / HashRouter / MemoryRouter / StaticRouter) is provided by the caller.
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="users" element={<Users />} />
        <Route path="users/:id" element={<User />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

function Layout() {
  return (
    <div className="routed">
      <nav>
        <NavLink to="/" end>Home</NavLink> · <NavLink to="/users">Users</NavLink>
      </nav>
      <Outlet />                      {/* the matched child route renders here */}
    </div>
  );
}

function Home() {
  const navigate = useNavigate();
  return (
    <div>
      <h4>Home</h4>
      <button onClick={() => navigate("/users/42")}>go to user 42</button>
    </div>
  );
}

function Users() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  return (
    <div>
      <h4>Users</h4>
      <input aria-label="search users" value={q} onChange={e => setParams(e.target.value ? { q: e.target.value } : {})} />
      <ul>
        {[1, 2, 3].filter(n => String(n).includes(q)).map(n => (
          <li key={n}><Link to={`/users/${n}`}>User {n}</Link></li>
        ))}
      </ul>
    </div>
  );
}

function User() {
  const { id } = useParams();
  return <h4>{`User ${id}`}</h4>;
}

function NotFound() {
  return <h4>Not found</h4>;
}
