const later = (value, ms) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
test("same mistake, guarded by expect.assertions(1)", () => {
  expect.assertions(1);
  expect(later("wrong", 50)).resolves.toBe("right");
});
