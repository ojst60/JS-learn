// A Knockout component defined as an AMD module, exactly the shape of the cart's components/remove/remove.js:
// dependencies (including the HTML template through the `text!` loader plugin), a view-model constructor
// that receives `params`, and a returned component definition { viewModel, template, synchronous }.
define(["ko", "pubSub", "services/cartService", "text!components/removeItem/removeItem.html"], function (
  ko,
  pubSub,
  cartService,
  template,
) {
  "use strict";

  function RemoveItemViewModel(params) {
    this.item = params.item; // a plain object from the cart JSON (the original uses mapped observables)
    this.removing = ko.observable(false);
    this.label = "lang_cart_item_remove";

    // `.bind(this)` everywhere: the pre-arrow-function way of keeping `this` when Knockout calls the handler
    this.removeItem = function () {
      if (this.removing()) return;
      this.removing(true);
      return cartService.removeItem(this.item.id).then(
        function () {
          this.removing(false);
          pubSub.publish("cart:item:removed", undefined, this.item.id); // analytics etc. listen to this
        }.bind(this),
      );
    }.bind(this);

    this.unsubscribe = pubSub.subscribe("cart:item:remove", this.removeItem, this.item.id); // namespaced by item id
  }

  // Knockout calls dispose() when the component's element is removed (e.g. its foreach entry goes away)
  RemoveItemViewModel.prototype.dispose = function () {
    this.unsubscribe();
    RemoveItemViewModel.disposed = (RemoveItemViewModel.disposed || 0) + 1;
  };

  return { viewModel: RemoveItemViewModel, template: template, synchronous: true };
});
