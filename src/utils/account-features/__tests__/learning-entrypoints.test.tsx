// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { MemoryRouter, useLocation } from "react-router"
import { afterEach, expect, it, vi } from "vitest"
import { ReviewDueTab } from "@/components/ui/selection-popover/review-due-tab"
import OptionsApp from "@/entrypoints/options/app"

const { loadHostedPage, useReviewDueCount } = vi.hoisted(() => ({
  loadHostedPage: vi.fn<() => void>(),
  useReviewDueCount: vi.fn<() => number>(() => 3),
}))

vi.mock("../flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))
vi.mock("@/entrypoints/options/pages/preference", () => ({
  PreferencePage: () => <p>Local preferences</p>,
}))
vi.mock("@/entrypoints/options/pages/notebase", () => {
  loadHostedPage()
  return { NotebasePage: () => <p>Hosted Notebase</p> }
})
vi.mock("@/entrypoints/options/pages/mcp", () => {
  loadHostedPage()
  return { McpPage: () => <p>Hosted MCP</p> }
})
vi.mock("@/hooks/use-review-due-count", () => ({ useReviewDueCount }))

function Pathname() {
  return <span data-testid="pathname">{useLocation().pathname}</span>
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

it.each(["/notebase", "/mcp"])(
  "blocks direct hosted route %s before loading its module",
  async (path) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Pathname />
        <OptionsApp />
      </MemoryRouter>,
    )
    expect(await screen.findByText("Local preferences")).toBeInTheDocument()
    expect(screen.getByTestId("pathname")).toHaveTextContent(/^\/$/)
    expect(loadHostedPage).not.toHaveBeenCalled()
  },
)

it("does not initialize the review-count hook when account features are off", () => {
  const { container } = render(<ReviewDueTab source="extension_selection_translation" />)
  expect(container).toBeEmptyDOMElement()
  expect(useReviewDueCount).not.toHaveBeenCalled()
})
