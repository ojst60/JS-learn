// §4 Google Tag Manager (and every tag manager) watches a plain array on window. Pushing works before the
// container script loads (the array just grows) and after (GTM replaces `push` with one that processes
// immediately). That queue-then-replace pattern is why analytics never has to wait for the vendor script.
export function createGtmSink(win, { name = "dataLayer" } = {}) {
  win[name] = win[name] || [];
  return {
    push(event) { win[name].push(event); },
    get events() { return win[name]; },
  };
}

export function gtmSnippet(containerId, { name = "dataLayer" } = {}) {
  // The official snippet, unminified. gtm.start marks when the container began loading.
  return `window.${name} = window.${name} || [];
window.${name}.push({ "gtm.start": Date.now(), event: "gtm.js" });
(function (d, s) {
  var f = d.getElementsByTagName(s)[0], j = d.createElement(s);
  j.async = true;
  j.src = "https://www.googletagmanager.com/gtm.js?id=${containerId}&l=${name}";
  f.parentNode.insertBefore(j, f);
})(document, "script");`;
}

// What a container does when it loads: drain what was queued, then take over push.
export function simulateTagManagerLoad(win, { name = "dataLayer", onEvent }) {
  const queue = win[name] || (win[name] = []);
  queue.forEach(onEvent);
  queue.push = function (event) {
    onEvent(event);
    return Array.prototype.push.call(queue, event);
  };
}
