// =====================================================================
// §9 vi.mock with a factory (explicit, no automock) + Testing Library under Vitest.
// =====================================================================
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserList } from "../src/components/UserList.jsx";
import { getUsers } from "../src/api.js";

vi.mock("../src/api.js", () => ({
  getUsers: vi.fn(),                 // factory: you list exactly what the mock module exports
  getUser: vi.fn(),
}));

describe("<UserList> (vitest)", () => {
  it("loads and lists users", async () => {
    getUsers.mockResolvedValue([{ id: 1, name: "Ada" }]);
    render(<UserList />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Ada" })).toBeInTheDocument();
  });

  it("reports errors", async () => {
    getUsers.mockRejectedValue(new Error("HTTP 503"));
    render(<UserList />);
    expect(await screen.findByRole("alert")).toHaveTextContent("HTTP 503");
  });

  it("selects", async () => {
    getUsers.mockResolvedValue([{ id: 2, name: "Linus" }]);
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<UserList onSelect={onSelect} />);
    await user.click(await screen.findByRole("button", { name: "Linus" }));
    expect(onSelect).toHaveBeenCalledWith({ id: 2, name: "Linus" });
  });
});
