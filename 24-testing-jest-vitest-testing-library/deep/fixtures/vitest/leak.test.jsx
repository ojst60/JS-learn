import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
test("first test renders a heading", () => { render(<h1>Cart</h1>); expect(screen.getByRole("heading")).toBeTruthy(); });
test("second test renders the same component", () => { render(<h1>Cart</h1>); screen.getByRole("heading"); });
