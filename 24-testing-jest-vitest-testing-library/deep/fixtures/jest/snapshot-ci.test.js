test("a snapshot that was never committed", () => {
  expect({ total: 42 }).toMatchSnapshot();
});
