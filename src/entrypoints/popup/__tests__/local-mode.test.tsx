// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { expect, it, vi } from "vitest"
import { fakeBrowser } from "wxt/testing/fake-browser"
import { TooltipProvider } from "@/components/ui/base-ui/tooltip"
import { configAtom } from "@/utils/atoms/config"
import { CONFIG_STORAGE_KEY, DEFAULT_CONFIG } from "@/utils/constants/config"
import { sendMessage } from "@/utils/message"
import { popupModeSwitchAtom } from "../atoms/popup-mode-switch"
import { TranslateControls } from "../components/translate-controls"
import { readPopupStartupState } from "../startup"

vi.mock("@/utils/account-features/flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))
vi.mock("@/utils/message", () => ({
  sendMessage: vi.fn<(...args: unknown[]) => Promise<void>>(async () => {}),
  onMessage: vi.fn<(...args: unknown[]) => void>(),
}))
vi.mock("@/utils/i18n", () => ({ i18n: { t: (key: string) => key } }))
vi.mock("../components/translate-button", () => ({ default: () => null }))

it("switches translation modes in the fork popup without reporting the click", async () => {
  fakeBrowser.reset()
  const config = structuredClone(DEFAULT_CONFIG)
  config.pageTranslation.mode = "translationOnly"
  config.pageTranslation.providerId = "google-translate-default"
  await fakeBrowser.storage.local.set({ [CONFIG_STORAGE_KEY]: config })
  const store = createStore()
  store.set(configAtom, config)
  store.set(popupModeSwitchAtom, (await readPopupStartupState()).popupModeSwitch)
  render(
    <Provider store={store}>
      <TooltipProvider>
        <TranslateControls />
      </TooltipProvider>
    </Provider>,
  )
  fireEvent.click(
    screen.getByRole("button", {
      name: "popup.translationModeToggle.tooltip.translationOnly.action",
    }),
  )
  await waitFor(() => expect(store.get(configAtom).pageTranslation.mode).toBe("bilingual"))
  expect(vi.mocked(sendMessage).mock.calls.map(([key]) => key)).not.toContain(
    "trackTranslationModeChangedEvent",
  )
})
