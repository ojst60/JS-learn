const makePrice = () => 100;
const fakePrice = makePrice();                                              // a const, but NOT a pure initializer
jest.mock("../../lib/pricing.js", () => ({ basePrice: () => fakePrice }));
test("never runs: the file fails to transform", () => {});
