import { test, expect } from "@playwright/test";
test.describe.configure({ mode: "serial" });
test("step 1: create the order", async () => {});
test("step 2: pay (fails)", async () => { expect("declined").toBe("paid"); });
test("step 3: confirmation email", async () => {});
