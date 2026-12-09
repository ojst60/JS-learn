import { useState } from "react";

export function SignupForm({ onSubmit }) {
  const [values, setValues] = useState({ email: "", password: "", terms: false });
  const [error, setError] = useState(null);

  const update = e => {
    const { name, type, value, checked } = e.target;
    setValues(v => ({ ...v, [name]: type === "checkbox" ? checked : value }));
  };

  function submit(e) {
    e.preventDefault();
    if (!values.email.includes("@")) return setError("Enter a valid email");
    if (values.password.length < 8) return setError("Password must be at least 8 characters");
    if (!values.terms) return setError("You must accept the terms");
    setError(null);
    onSubmit({ email: values.email, password: values.password });
  }

  return (
    // noValidate: we validate in JS. Without it the browser (and jsdom) blocks submission of an invalid
    // type="email" field BEFORE onSubmit runs, so our own error message never appears: a test caught this.
    <form onSubmit={submit} aria-label="sign up" noValidate>
      <label>Email <input name="email" type="email" value={values.email} onChange={update} /></label>
      <label>Password <input name="password" type="password" value={values.password} onChange={update} /></label>
      <label><input name="terms" type="checkbox" checked={values.terms} onChange={update} /> I accept the terms</label>
      {error && <p role="alert">{error}</p>}
      <button type="submit">Sign up</button>
    </form>
  );
}
