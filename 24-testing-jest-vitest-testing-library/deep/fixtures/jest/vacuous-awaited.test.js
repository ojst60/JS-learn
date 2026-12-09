const later = (value, ms) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
test("awaited: the failure is reported where it belongs", async () => {
  await expect(later("wrong", 50)).resolves.toBe("right");
});
