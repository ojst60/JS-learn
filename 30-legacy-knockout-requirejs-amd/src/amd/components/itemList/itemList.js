define(["ko", "pubSub", "text!components/itemList/itemList.html"], function (ko, pubSub, template) {
  "use strict";

  function ItemListViewModel(params) {
    var self = this; // the other pre-arrow idiom: `var self = this`

    self.items = ko.observableArray(ko.unwrap(params.items) || []);
    self.currency = params.currency || "USD";

    // computed: re-evaluates when items() changes (dependency tracked automatically on first read)
    self.total = ko.pureComputed(function () {
      return self.items().reduce(function (sum, item) { return sum + item.price * item.quantity; }, 0);
    });
    self.formattedTotal = ko.pureComputed(function () {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: self.currency }).format(self.total());
    });
    self.isEmpty = ko.pureComputed(function () { return self.items().length === 0; });

    self.formatPrice = function (item) {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: self.currency }).format(item.price);
    };

    // When the service publishes a new cart, update the array. foreach diffs by OBJECT IDENTITY, so the naive
    // `self.items(cart.items)` (fresh JSON objects) would tear down and recreate every row and every child
    // component (amd-demo.js measured 3 dispose() calls for one removal). Keep the surviving objects instead;
    // knockout-mapping's `key` option does the same thing generically.
    self.unsubscribe = pubSub.subscribe("cart:update", function (cart) {
      var existing = self.items();
      self.items(
        cart.items.map(function (incoming) {
          var kept = existing.find(function (e) { return e.id === incoming.id; });
          if (kept) { kept.quantity = incoming.quantity; kept.price = incoming.price; } // plain fields: the DOM text for these would not refresh (they are not observables)
          return kept || incoming;
        }),
      );
    });
  }

  ItemListViewModel.prototype.dispose = function () { this.unsubscribe(); };

  return { viewModel: ItemListViewModel, template: template, synchronous: true };
});
