import { Link, Route, Routes, useParams } from "react-router-dom";

function Product() {
  const { id } = useParams();
  return <h1>{`Product ${id}`}</h1>;
}

// The router (BrowserRouter in the app, MemoryRouter in tests) is supplied by the caller.
export function Nav() {
  return (
    <div>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link> <Link to="/products/7">Product 7</Link>
      </nav>
      <Routes>
        <Route path="/" element={<h1>Home</h1>} />
        <Route path="/about" element={<h1>About</h1>} />
        <Route path="/products/:id" element={<Product />} />
        <Route path="*" element={<h1>Not found</h1>} />
      </Routes>
    </div>
  );
}
