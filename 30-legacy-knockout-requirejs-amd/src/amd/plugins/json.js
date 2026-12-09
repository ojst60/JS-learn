// A minimal RequireJS LOADER PLUGIN, to show how `text!` works. Usage: define(["json!config/routes.json"], ...)
// A plugin is a module with a `load(name, parentRequire, onload, config)` method. `text` from npm does the
// same with XHR in the browser and fs in Node, plus `write()` so the r.js optimizer can inline the files.
define(function () {
  "use strict";

  var buildMap = {};

  return {
    load: function (name, req, onload, config) {
      var url = req.toUrl(name); // resolves relative to baseUrl / paths; keeps the extension because there is one
      var fs = require.nodeRequire("fs"); // RequireJS in Node exposes Node's require here; browsers would XHR
      var text;
      try {
        // Synchronous on purpose: the r.js optimizer traces the graph synchronously and reports
        // "Loader plugin did not call the load callback in the build" for async plugins (the first version
        // of this file used fs.readFile and failed exactly that way). requirejs-text does the same in Node.
        text = fs.readFileSync(url, "utf8");
      } catch (err) {
        return onload.error(err);
      }
      if (config.isBuild) buildMap[name] = text; // the optimizer traces dependencies with isBuild = true
      onload(JSON.parse(text));
    },
    // Called by the optimizer for each json! dependency: emit a named module that returns the parsed value
    write: function (pluginName, moduleName, write) {
      if (moduleName in buildMap) {
        write("define('" + pluginName + "!" + moduleName + "', function () { return " + buildMap[moduleName] + "; });\n");
      }
    },
  };
});
