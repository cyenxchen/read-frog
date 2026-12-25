import { expect, it, vi } from "vitest"
import { browser, storage } from "#imports"
import {
  setupConfigSync,
  syncConfigAfterUpdate,
  noteConfigSyncSessionChange,
} from "@/entrypoints/background/config-sync"
import {
  setupConnectedAppsHandlers,
  saveToConnectedApp,
} from "@/entrypoints/background/connected-apps"
import { CONFIG_SYNC_LOCKED_ITEM } from "@/utils/config-sync/browser-storage"

const register = vi.hoisted(() => vi.fn<(name: string) => void>())
vi.mock("../flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))
vi.mock("@/utils/message", () => ({ onMessage: register }))
vi.mock("@/utils/config/storage", () => ({ getLocalConfig: async () => null }))
vi.mock("@/utils/orpc/background-client", () => ({ backgroundOrpcClient: {} }))
vi.mock("@/utils/auth/background-auth-client", () => ({ backgroundAuthClient: {} }))
it("clears stale sync locks and alarms without registering cloud handlers", async () => {
  const clear = vi.spyOn(browser.alarms, "clear").mockResolvedValue(undefined)
  const removeItem = vi.spyOn(storage, "removeItem").mockResolvedValue(undefined)
  const ready = Promise.resolve()
  setupConfigSync(() => ready)
  await ready
  syncConfigAfterUpdate()
  noteConfigSyncSessionChange()
  expect(register).not.toHaveBeenCalled()
  expect(clear.mock.calls.flat()).toEqual([
    "config-sync-interval",
    "config-sync-retry",
    "config-sync-due",
  ])
  expect(removeItem).toHaveBeenCalledWith(CONFIG_SYNC_LOCKED_ITEM)
})

it("registers local Anki handlers and rejects account saves", async () => {
  setupConnectedAppsHandlers()
  expect(register.mock.calls.map(([name]) => name)).toEqual([
    "saveToConnectedApp",
    "probeConnectedApp",
    "queryConnectedApp",
  ])
  await expect(
    saveToConnectedApp({ app: "maimemo", words: ["word"], notepadId: "notes" }),
  ).resolves.toEqual({ ok: false, error: { kind: "needs_setup", reason: "not_connected" } })
})
