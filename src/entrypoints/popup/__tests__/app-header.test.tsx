// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import App from "../app"

const state = vi.hoisted(() => ({ accountFeaturesEnabled: true }))

vi.mock("@/hooks/use-feature-on", () => ({
  useFeatureOn: () => true,
}))
vi.mock("@/utils/i18n", () => ({ i18n: { t: (key: string) => key } }))
vi.mock("@/utils/account-features/flag", () => ({
  get ACCOUNT_FEATURES_ENABLED() {
    return state.accountFeaturesEnabled
  },
}))
vi.mock("@/utils/navigation", () => ({ openOptionsPage: vi.fn<() => Promise<void>>() }))

// The header is what is under test: everything in it is a stub that says what it is.
function stub(testId: string) {
  return () => <div data-testid={testId} />
}
vi.mock("@/components/user-account-menu", () => ({ UserAccountMenuPopup: stub("account") }))
vi.mock("../components/translation-hub-button", () => ({
  TranslationHubButton: stub("translation-hub"),
}))
vi.mock("../components/usage-ring", () => ({ UsageRing: stub("usage-ring") }))
vi.mock("../components/simple-mode-button", () => ({ SimpleModeButton: stub("simple-mode") }))

vi.mock("@/components/config-sync/config-sync-notices", () => ({
  ConfigSyncNotices: () => null,
  ConfigSyncOnOpen: () => null,
}))
vi.mock("../components/ai-smart-context", () => ({ AISmartContext: stub("ai-smart-context") }))
vi.mock("../components/language-options-selector", () => ({ default: stub("languages") }))
vi.mock("../components/more-menu", () => ({ MoreMenu: () => null }))
vi.mock("../components/payment-due-notice", () => ({ PaymentDueNotice: stub("payment-due") }))
vi.mock("../components/popup-tiles", () => ({ PopupTiles: stub("tiles") }))
vi.mock("../components/providers-field", () => ({ default: stub("providers") }))
vi.mock("../components/store-review-prompt", () => ({ StoreReviewPrompt: () => null }))
vi.mock("../components/translate-controls", () => ({ TranslateControls: stub("translate") }))

/** The header's right-hand buttons, left to right. */
function headerButtons() {
  return [...screen.getByTestId("simple-mode").parentElement!.children].map((el) =>
    el.getAttribute("data-testid"),
  )
}

beforeEach(() => {
  state.accountFeaturesEnabled = true
})

describe("popup header", () => {
  it("keeps the hosted Translation Hub out even in account-enabled tests", () => {
    render(<App />)
    expect(screen.queryByTestId("translation-hub")).not.toBeInTheDocument()
    expect(screen.getByTestId("account")).toBeInTheDocument()
    expect(headerButtons()).toEqual(["usage-ring", "simple-mode"])
  })

  it("keeps Simple mode but hides hosted controls in the account-off fork", () => {
    state.accountFeaturesEnabled = false
    render(<App />)
    expect(screen.queryByTestId("translation-hub")).not.toBeInTheDocument()
    expect(screen.queryByTestId("account")).not.toBeInTheDocument()
    expect(screen.queryByTestId("ai-smart-context")).not.toBeInTheDocument()
    expect(screen.queryByTestId("payment-due")).not.toBeInTheDocument()
    expect(screen.getByTestId("translate")).toBeInTheDocument()
    expect(screen.getByTestId("providers")).toBeInTheDocument()
    expect(headerButtons()).toEqual(["simple-mode"])
  })
})
