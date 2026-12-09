// A "service" module: talks to an API (here: in-memory), returns promises. Components depend on it by id.
define(["pubSub"], function (pubSub) {
  "use strict";

  var cart = {
    items: [
      { id: "1001", name: "Poetry book", price: 12.0, quantity: 2 },
      { id: "1002", name: "Road atlas", price: 35.5, quantity: 1 },
      { id: "1003", name: "Gift card", price: 20.0, quantity: 1, itemType: "GiftCard" },
    ],
  };
  var latency = 5;

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  return {
    getCart: function () {
      return new Promise(function (resolve) { setTimeout(function () { resolve(clone(cart)); }, latency); });
    },
    removeItem: function (id) {
      return new Promise(function (resolve) {
        setTimeout(function () {
          cart.items = cart.items.filter(function (item) { return item.id !== id; });
          var snapshot = clone(cart);
          pubSub.publish("cart:update", undefined, snapshot); // everyone interested re-renders from the new cart
          resolve(snapshot);
        }, latency);
      });
    },
    _reset: function (items) { cart.items = clone(items); },
  };
});
