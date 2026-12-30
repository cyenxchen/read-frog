import { expect, it, vi } from "vitest"
import { fakeBrowser } from "wxt/testing/fake-browser"
import { storage } from "#imports"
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
