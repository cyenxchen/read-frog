import { expect, it, vi } from "vitest"
import { fakeBrowser } from "wxt/testing/fake-browser"
import { storage } from "#imports"
import { popupHost } from "../host"
import { readPopupStartupState } from "../startup"

vi.mock("@/utils/account-features/flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))

it("ignores an existing popup experiment enrollment in the account-off fork", async () => {
  fakeBrowser.reset()
  await storage.setItem("local:popupModeSwitch", { variant: "test", exposed: false })
  await storage.setItem("local:extensionExperiments", {
    askedAt: 0,
    answered: true,
    running: { "popup-mode-switch": true },
  })

  expect((await readPopupStartupState()).popupModeSwitch).toBeNull()
})

it("skips manga probes with cached access while reading page translation", async () => {
  fakeBrowser.reset()
  await storage.setItem("local:mangaAccess", { allowed: true, session: null, askedAt: 1 })
  const host = popupHost()
  vi.spyOn(host, "readTab").mockResolvedValue({ id: 7, url: "https://example.org/" })
  const page = vi.spyOn(host, "readPageTranslationEnabled").mockResolvedValue(true)
  const manga = vi.spyOn(host, "getMangaTabState").mockResolvedValue({
    available: true,
    enabled: true,
    startsByItself: true,
  })
  try {
    const state = await readPopupStartupState()
    expect(page).toHaveBeenCalledWith(7)
    expect(state.isPageTranslated).toBe(true)
    expect(manga).not.toHaveBeenCalled()
    expect(state).toMatchObject({ mangaAllowed: false, mangaTab: { available: false } })
  } finally {
    vi.restoreAllMocks()
  }
})
