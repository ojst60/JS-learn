// =====================================================================
// §8 Components that need providers: a render helper with MemoryRouter.
// The same idea wraps Redux <Provider>, theme providers, i18n, etc.
// =====================================================================
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { Nav } from "../src/components/Nav.jsx";

const future = { v7_startTransition: true, v7_relativeSplatPath: true };
function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]} future={future}><Nav /></MemoryRouter>);
}

describe("<Nav>", () => {
  it("renders the route for the initial path", () => {
    renderAt("/about");
    expect(screen.getByRole("heading", { name: "About" })).toBeInTheDocument();
  });

  it("navigates with links and reads params", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(screen.getByRole("link", { name: "Product 7" }));
    expect(screen.getByRole("heading", { name: "Product 7" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Home" }));
    expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument();
  });

  it("shows not found for unknown paths", () => {
    renderAt("/nope");
    expect(screen.getByRole("heading", { name: "Not found" })).toBeInTheDocument();
  });
});
