// =====================================================================
// §4 + §7 jest.mock a module the component depends on; async queries (findBy*, waitFor).
// =====================================================================
import { render, screen, waitFor, waitForElementToBeRemoved, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserList } from "../src/components/UserList.jsx";
import { getUsers } from "../src/api.js";

jest.mock("../src/api.js");      // automock: every export becomes a jest.fn(). Hoisted above the imports.

describe("<UserList>", () => {
  it("shows a loading state, then the users", async () => {
    getUsers.mockResolvedValue([{ id: 1, name: "Ada" }, { id: 2, name: "Linus" }]);
    render(<UserList />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    const list = await screen.findByRole("list", { name: "users" });      // findBy*: waits (default 1000ms) for it to appear
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);         // within: scope queries to an element
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(getUsers).toHaveBeenCalledTimes(1);
    expect(getUsers).toHaveBeenCalledWith({ signal: expect.any(AbortSignal) });
  });

  it("calls onSelect with the clicked user", async () => {
    getUsers.mockResolvedValue([{ id: 1, name: "Ada" }]);
    const onSelect = jest.fn();
    const user = userEvent.setup();
    render(<UserList onSelect={onSelect} />);

    await user.click(await screen.findByRole("button", { name: "Ada" }));
    expect(onSelect).toHaveBeenCalledWith({ id: 1, name: "Ada" });
  });

  it("shows an error state", async () => {
    getUsers.mockRejectedValue(new Error("HTTP 500"));
    render(<UserList />);
    await waitForElementToBeRemoved(() => screen.queryByRole("status"));
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load users: HTTP 500");
  });

  it("shows an empty state", async () => {
    getUsers.mockResolvedValue([]);
    render(<UserList />);
    await waitFor(() => expect(screen.getByText("No users")).toBeInTheDocument());   // waitFor: retry an assertion
  });
});
