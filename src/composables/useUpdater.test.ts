import { beforeEach, describe, expect, it, vi } from "vitest";

// El estado del actualizador vive a nivel de módulo: cada prueba carga una copia limpia.
const check = vi.fn();
const install = vi.fn();
vi.mock("../services/updateService", () => ({ checkForUpdates: () => check() }));
vi.mock("../services/fontService", () => ({ isTauri: true }));

async function fresh() {
  vi.resetModules();
  return (await import("./useUpdater")).useUpdater();
}
const none = () => Promise.resolve({ available: false, version: null });
const found = (version = "0.2.0") => Promise.resolve({ available: true, version, install });

beforeEach(() => {
  vi.useFakeTimers();
  check.mockReset();
  install.mockReset();
  install.mockResolvedValue(undefined);
});

describe("silent check at startup", () => {
  it("only notifies: shows the toast and never installs by itself", async () => {
    check.mockImplementation(() => found());
    const u = await fresh();
    await u.startupCheck(true);
    expect(u.status.value).toBe("available");
    expect(u.latestVersion.value).toBe("0.2.0");
    expect(u.toastVisible.value).toBe(true);
    expect(install).not.toHaveBeenCalled();
  });
  it("stays quiet when there is nothing new or when it fails", async () => {
    check.mockImplementation(none);
    const u = await fresh();
    await u.startupCheck(true);
    expect(u.status.value).toBe("idle");
    expect(u.toastVisible.value).toBe(false);

    check.mockImplementation(() => Promise.reject(new Error("offline")));
    const v = await fresh();
    await v.startupCheck(true);
    expect(v.status.value).toBe("idle");
    expect(v.errorMessage.value).toBe("");
  });
  it("does nothing when the user turned it off", async () => {
    const u = await fresh();
    await u.startupCheck(false);
    expect(check).not.toHaveBeenCalled();
  });
  it("hides the toast by itself after a while", async () => {
    check.mockImplementation(() => found());
    const u = await fresh();
    await u.startupCheck(true);
    vi.advanceTimersByTime(12_001);
    expect(u.toastVisible.value).toBe(false);
    expect(u.status.value).toBe("available"); // el aviso del botón sigue
  });
});

describe("user-requested check", () => {
  it("opening the panel checks, and reports being up to date", async () => {
    check.mockImplementation(none);
    const u = await fresh();
    u.openPanel();
    await vi.waitFor(() => expect(u.status.value).toBe("uptodate"));
    expect(u.panelOpen.value).toBe(true);
    expect(u.toastVisible.value).toBe(false);
  });
  it("shows the error message when the check fails", async () => {
    check.mockImplementation(() => Promise.reject(new Error("no connection")));
    const u = await fresh();
    await u.checkNow();
    expect(u.status.value).toBe("error");
    expect(u.errorMessage.value).toBe("no connection");
  });
  it("does not check again when an update is already known", async () => {
    check.mockImplementation(() => found());
    const u = await fresh();
    await u.startupCheck(true);
    u.openPanel();
    expect(check).toHaveBeenCalledTimes(1);
  });
  it("opening the panel during the silent check turns it into a visible result", async () => {
    let finish!: (v: unknown) => void;
    check.mockImplementation(() => new Promise((r) => { finish = r; }));
    const u = await fresh();
    const pending = u.startupCheck(true);
    u.openPanel();
    finish({ available: false, version: null });
    await pending;
    expect(u.status.value).toBe("uptodate");
  });
});

describe("installing", () => {
  it("installs only when the user asks, once", async () => {
    check.mockImplementation(() => found("0.3.0"));
    const u = await fresh();
    await u.checkNow();
    await u.installNow();
    expect(install).toHaveBeenCalledTimes(1);
    expect(u.status.value).toBe("installed");
    await u.installNow();
    expect(install).toHaveBeenCalledTimes(1);
  });
  it("reports an install failure", async () => {
    check.mockImplementation(() => found());
    install.mockRejectedValue(new Error("signature mismatch"));
    const u = await fresh();
    await u.checkNow();
    await u.installNow();
    expect(u.status.value).toBe("error");
    expect(u.errorMessage.value).toBe("signature mismatch");
  });
  it("cannot install when nothing was found", async () => {
    const u = await fresh();
    await u.installNow();
    expect(install).not.toHaveBeenCalled();
  });
});
