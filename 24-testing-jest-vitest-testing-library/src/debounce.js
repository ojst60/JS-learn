export function debounce(fn, ms) {
  let timer;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}

export function retry(fn, { attempts = 3, delayMs = 100, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  return (async () => {
    let lastError;
    for (let i = 0; i < attempts; i++) {
      try {
        return await fn(i);
      } catch (err) {
        lastError = err;
        if (i < attempts - 1) await sleep(delayMs * 2 ** i);
      }
    }
    throw lastError;
  })();
}
