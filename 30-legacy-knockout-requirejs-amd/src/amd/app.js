// The application entry: a legacy cart often names it like `Shop.Cart.UI`, loaded by the server's
// inline <script> with `require(['Shop.Cart.UI'], function (CartUI) { CartUI(document.getElementById('cartApp')) })`.
// It registers components and bindings, then applies bindings ONCE to the root element.
define([
  "ko",
  "pubSub",
  "services/cartService",
  "components/itemList/itemList",
  "components/removeItem/removeItem",
  "customBindings/i18nText",
  "json!config/routes.json",
], function (ko, pubSub, cartService, itemList, removeItem, i18nText, routes) {
  "use strict";

  var registered = false;

  function registerOnce() {
    if (registered) return;
    ko.components.register("item-list", itemList); // <item-list params="..."> becomes usable
    ko.components.register("remove-item", removeItem);
    ko.bindingHandlers.i18nText = i18nText; // data-bind="i18nText: ..." becomes usable
    registered = true;
  }

  function start(rootElement) {
    registerOnce();
    return cartService.getCart().then(function (cart) {
      var viewModel = {
        cart: ko.observable(cart),
        routes: routes,
        locale: i18nText.locale,
        orderUrl: ko.pureComputed(function () { return routes.order + "?items=" + viewModel.cart().items.length; }),
      };
      rootElement.innerHTML =
        '<item-list params="items: cart().items, currency: \'USD\'"></item-list>' +
        '<a class="cart-order" data-bind="attr: { href: orderUrl }">Place order</a>';
      ko.applyBindings(viewModel, rootElement);
      pubSub.subscribe("cart:update", function (newCart) { viewModel.cart(newCart); });
      return viewModel;
    });
  }

  return { start: start, registerOnce: registerOnce };
});
