// =====================================================================
// §7 Forms: type, check, submit; assert validation messages via role="alert".
// =====================================================================
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignupForm } from "../src/components/SignupForm.jsx";

function setup() {
  const onSubmit = jest.fn();
  const user = userEvent.setup();
  render(<SignupForm onSubmit={onSubmit} />);
  return {
    user,
    onSubmit,
    email: screen.getByLabelText(/email/i),
    password: screen.getByLabelText(/password/i),
    terms: screen.getByRole("checkbox", { name: /accept the terms/i }),
    submit: screen.getByRole("button", { name: /sign up/i }),
  };
}

describe("<SignupForm>", () => {
  it("submits valid data without the terms flag", async () => {
    const { user, onSubmit, email, password, terms, submit } = setup();
    await user.type(email, "ada@example.com");
    await user.type(password, "correct horse");
    await user.click(terms);
    await user.click(submit);
    expect(onSubmit).toHaveBeenCalledWith({ email: "ada@example.com", password: "correct horse" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["ada", "correct horse", true, "Enter a valid email"],
    ["ada@example.com", "short", true, "Password must be at least 8 characters"],
    ["ada@example.com", "correct horse", false, "You must accept the terms"],
  ])("rejects %s / %s / terms=%s", async (emailValue, passwordValue, acceptTerms, message) => {
    const { user, onSubmit, email, password, terms, submit } = setup();
    await user.type(email, emailValue);
    await user.type(password, passwordValue);
    if (acceptTerms) await user.click(terms);
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits with the keyboard", async () => {
    const { user, onSubmit, email, password, terms } = setup();
    await user.type(email, "ada@example.com");
    await user.click(terms);
    await user.type(password, "correct horse{Enter}");   // Enter inside a TEXT field triggers implicit submission
    // (Enter on a focused checkbox does nothing: the first version of this test pressed Enter after clicking `terms`)
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
