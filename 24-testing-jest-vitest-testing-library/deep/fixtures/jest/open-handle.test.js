test("starts a poller and forgets to stop it", () => {
  setInterval(() => {}, 1000);
  expect(true).toBe(true);
});
