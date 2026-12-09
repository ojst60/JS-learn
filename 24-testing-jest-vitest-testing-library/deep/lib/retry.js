// retry with exponential backoff: awaits between attempts, which is what makes fake timers tricky.
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function retry(fn, { retries = 3, delay = 100 } = {}) {
  for (let attempt = 1; ; attempt++) {
    try { return await fn(attempt); } catch (err) {
      if (attempt >= retries) throw err;
      await sleep(delay * 2 ** (attempt - 1));
    }
  }
}
