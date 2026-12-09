// =====================================================================
// §4 Mocking I/O: inject a fake fetch, or stub the global. Spy on console.
// =====================================================================
import { getUser, getUsers } from "../src/api.js";
import { log, withTiming } from "../src/logger.js";

const jsonResponse = (body, init = {}) => ({
  ok: init.status ? init.status < 400 : true,
  status: init.status ?? 200,
  json: async () => body,
});

describe("getUsers with an injected fetch", () => {
  it("returns parsed users and passes the signal through", async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse([{ id: 1, name: "Ada" }]));
    const controller = new AbortController();

    const users = await getUsers({ fetchImpl, signal: controller.signal });

    expect(users).toEqual([{ id: 1, name: "Ada" }]);
    expect(fetchImpl).toHaveBeenCalledWith("/api/users", { signal: controller.signal });
  });

  it("throws on HTTP errors", async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse({}, { status: 500 }));
    await expect(getUsers({ fetchImpl })).rejects.toThrow("HTTP 500");
  });
});

describe("getUser with the global fetch stubbed", () => {
  beforeEach(() => {
    globalThis.fetch = jest.fn();                   // jsdom has no fetch; define it per test
  });
  afterEach(() => {
    delete globalThis.fetch;
  });

  it("returns null on 404", async () => {
    globalThis.fetch.mockResolvedValue(jsonResponse(null, { status: 404 }));
    await expect(getUser(9)).resolves.toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/users/9");
  });

  it("validates the id before calling the network", async () => {
    await expect(getUser("9")).rejects.toThrow(TypeError);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});

describe("logger", () => {
  it("routes levels to console methods (spied, silenced, restored)", () => {
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    log("info", "hello");
    log("error", "bad");

    expect(logSpy).toHaveBeenCalledWith("[info] hello");
    expect(errorSpy).toHaveBeenCalledWith("[error] bad");
    // restoreMocks: true in jest.config restores the real console after each test
  });

  it("uses console.warn for warnings", () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    log("warn", "careful");
    expect(warnSpy).toHaveBeenCalledWith("[warn] careful");
  });

  it("measures with an injected clock", () => {
    const now = jest.fn().mockReturnValueOnce(1000).mockReturnValueOnce(1250);
    const timed = withTiming(x => x * 2, now);
    expect(timed(21)).toEqual({ result: 42, ms: 250 });
  });
});
