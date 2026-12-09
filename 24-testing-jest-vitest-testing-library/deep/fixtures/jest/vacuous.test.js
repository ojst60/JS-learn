const later = (value, ms) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
test("forgot to await an async assertion", () => {
  expect(later("wrong", 50)).resolves.toBe("right");      // finishes after the test has already passed
});
test("the next, innocent test", async () => {
  await later(null, 100);
  expect(1).toBe(1);
});
