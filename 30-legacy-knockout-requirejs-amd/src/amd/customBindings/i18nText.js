// A custom binding handler: data-bind="i18nText: 'lang_cart_total'" writes a translated string.
// `update` re-runs whenever an observable
// it reads changes: the key may be an observable, and the locale table itself is an observable, so switching
// language re-renders every bound element.
define(["ko"], function (ko) {
  "use strict";

  var tables = {
    en: { lang_cart_total: "Total", lang_cart_item_remove: "Remove item", lang_cart_empty: "Your cart is empty" },
    fr: { lang_cart_total: "Total", lang_cart_item_remove: "Supprimer l'article", lang_cart_empty: "Votre panier est vide" },
  };
  var locale = ko.observable("en");

  var handler = {
    update: function (element, valueAccessor) {
      var key = ko.unwrap(valueAccessor()); // unwrap: works for a plain string or an observable
      var table = tables[locale()] || tables.en; // reading locale() registers a dependency
      element.textContent = table[key] || "[" + key + "]";
    },
  };

  handler.locale = locale; // exposed so the app (or a test) can switch language
  return handler;
});
