// A mock for the service, swapped in through RequireJS `paths` in a separate context (what Squire.js
// automates in the cart's Jasmine specs: injector.mock("cart/services/cartSdkService", mock)).
define(["pubSub"], function (pubSub) {
  "use strict";
  var calls = [];
  return {
    calls: calls,
    getCart: function () { return Promise.resolve({ items: [{ id: "X1", name: "Mocked", price: 1, quantity: 1 }] }); },
    removeItem: function (id) {
      calls.push(id);
      var cart = { items: [] };
      pubSub.publish("cart:update", undefined, cart);
      return Promise.resolve(cart);
    },
  };
});
