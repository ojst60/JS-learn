// =====================================================================
// §7 Testing Library: render, query like a user, interact with userEvent, assert with jest-dom.
// =====================================================================
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Counter } from "../src/components/Counter.jsx";

describe("<Counter>", () => {
  it("renders the initial count", () => {
    render(<Counter initial={3} />);
    expect(screen.getByText("Count: 3")).toBeInTheDocument();      // getBy*: throws if missing → good default
    expect(screen.getByRole("button", { name: /decrement/i })).toBeEnabled();
  });

  it("increments and decrements with clicks", async () => {
    const user = userEvent.setup();                                 // simulates real user interaction sequences
    render(<Counter />);

    await user.click(screen.getByRole("button", { name: /increment/i }));
    await user.click(screen.getByRole("button", { name: /increment/i }));
    expect(screen.getByText("Count: 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /decrement/i }));
    expect(screen.getByText("Count: 1")).toBeInTheDocument();
  });

  it("disables decrement at zero", async () => {
    const user = userEvent.setup();
    render(<Counter />);
    const decrement = screen.getByRole("button", { name: /decrement/i });
    expect(decrement).toBeDisabled();
    await user.click(decrement);                                    // clicking a disabled button does nothing
    expect(screen.getByText("Count: 0")).toBeInTheDocument();
  });

  it("uses the step from the input", async () => {
    const user = userEvent.setup();
    render(<Counter />);
    const step = screen.getByLabelText(/step/i);                    // query by label: accessible AND robust
    await user.clear(step);
    await user.type(step, "5");
    expect(step).toHaveValue(5);
    await user.click(screen.getByRole("button", { name: /increment/i }));
    expect(screen.getByText("Count: 5")).toBeInTheDocument();
    expect(screen.queryByText("Count: 1")).not.toBeInTheDocument(); // queryBy*: returns null instead of throwing
  });

  it("resets", async () => {
    const user = userEvent.setup();
    render(<Counter initial={10} />);
    await user.click(screen.getByRole("button", { name: /increment/i }));
    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(screen.getByText("Count: 10")).toBeInTheDocument();
  });
});
