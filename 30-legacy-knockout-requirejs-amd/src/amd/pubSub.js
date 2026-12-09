// AMD module (RequireJS). `define(factory)` with no dependency array: the factory's return value IS the module.
// A global publish/subscribe bus with an
// optional namespace, used to decouple components ("cart:item:remove", "cart:update").
define(function () {
  "use strict";

  var subscribers = {}; // key -> [callback] or key -> { namespace -> [callback] }
  var namespacePrefix = "cart:";

  function listFor(key, namespace, create) {
    if (!subscribers[key]) {
      if (!create) return null;
      subscribers[key] = namespace ? {} : [];
    }
    if (!namespace) return subscribers[key];
    var ns = namespacePrefix + namespace;
    if (!subscribers[key][ns]) {
      if (!create) return null;
      subscribers[key][ns] = [];
    }
    return subscribers[key][ns];
  }

  return {
    publish: function (key, namespace /*, ...params */) {
      var params = Array.prototype.slice.call(arguments, 2);
      var list = listFor(key, namespace, false);
      if (!list) return 0;
      list.slice().forEach(function (callback) { callback.apply(null, params); });
      return list.length;
    },
    // The original returns nothing, so a subscriber can never unsubscribe: component instances leak their
    // handlers for the life of the page. Returning an unsubscribe function fixes that (exercise 9).
    subscribe: function (key, callback, namespace) {
      var list = listFor(key, namespace, true);
      list.push(callback);
      return function unsubscribe() {
        var i = list.indexOf(callback);
        if (i >= 0) list.splice(i, 1);
      };
    },
    reset: function () { subscribers = {}; },
  };
});
