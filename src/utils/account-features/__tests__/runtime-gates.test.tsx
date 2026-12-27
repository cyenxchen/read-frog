// @vitest-environment jsdom
import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { afterEach, expect, it, vi } from "vitest"
import { SaveNoteButton } from "@/components/custom-action/save-note-button"
import { useHostedAiStatus } from "@/components/llm-providers/use-hosted-ai-status"
import { useNoteSuggestion } from "@/components/note-suggestion/use-note-suggestion"
import { openDestination } from "@/entrypoints/content-runtime/selection/save-words/destinations"
import { buildAiConfigHelperPrompt } from "@/entrypoints/options/pages/custom-actions/action-config-form/ai-config-helper-prompt"
import {
  currentVideoIdAtom,
  sourceTrackAtom,
  subtitlesStore,
} from "@/entrypoints/subtitles.content/atoms"
import { aiFetcherFactories } from "@/entrypoints/subtitles.content/platforms/ai-fetcher"
import { createYoutubeSubtitlesAdapter } from "@/entrypoints/subtitles.content/platforms/youtube"
import { SubtitlesSidebarItem } from "@/entrypoints/subtitles.content/ui/subtitles-settings-panel/components/subtitles-sidebar-item"
import { configAtom } from "@/utils/atoms/config"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { DEFAULT_PROVIDER_CONFIG } from "@/utils/constants/providers"
import { getBuiltInDictionaryAction, getSelectionToolbarActions } from "@/utils/custom-actions"
import { getGuideDictionaryNotebaseState } from "@/utils/guide/dictionary-notebase"

const { stream, hostedQuery, toast } = vi.hoisted(() => ({
  stream: vi.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({}),
  hostedQuery: vi.fn<() => Promise<unknown>>().mockResolvedValue({}),
  toast: vi.fn<(...args: unknown[]) => void>(),
}))
vi.mock("../flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))
vi.mock("@/utils/auth/auth-client", () => ({
  authClient: { useSession: () => ({ data: null, isPending: false }) },
}))
vi.mock("@/utils/orpc/client", () => ({
  orpc: {
    hostedAi: {
      status: {
        queryOptions: (options: object) => ({ queryFn: hostedQuery, ...options }),
        queryKey: () => ["hosted-status"],
      },
    },
  },
}))
vi.mock("@/components/custom-action/use-save-to-notebase", () => ({
  useSaveToNotebase: () => ({
    save: () => {},
    isSaving: false,
    isAuthenticated: false,
    hasCurrentAccount: false,
  }),
}))
vi.mock("@/utils/content-script/background-stream-client", () => ({
  streamBackgroundNoteSuggestion: stream,
}))
vi.mock("@/utils/host/translate/webpage-context", () => ({
  getOrCreateWebPageContext: async () => ({
    webTitle: "Title",
    webDescription: "",
    webContent: "Article",
  }),
}))
vi.mock("@/utils/subtitles/toast", () => ({ showAnchoredSubtitlesToast: toast }))
vi.mock("@/entrypoints/subtitles.content/ui/subtitles-ui-context", () => ({
  useSubtitlesUI: () => ({
    supportsSidebar: true,
    hasSubtitlesAvailable: async () => false,
    toggleSubtitles: () => {},
  }),
}))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function wrapper({ children }: { children: ReactNode }) {
  const store = createStore()
  store.set(configAtom, structuredClone(DEFAULT_CONFIG))
  return <Provider store={store}>{children}</Provider>
}

it("note suggestion never starts an LLM request, even with its saved enabled flag", async () => {
  const { result } = renderHook(
    () => useNoteSuggestion("selectionToolbar.translate.noteSuggestion"),
    { wrapper },
  )
  const config = DEFAULT_PROVIDER_CONFIG.openai
  await act(async () =>
    result.current.maybeFire({
      sessionKey: "test:0",
      selectionText: "word",
      savedSelectionText: "word",
      paragraphsText: "A word in context.",
      targetLangName: "English",
      webTitle: "Title",
      page: { kind: "document" },
      provider: { kind: "local", id: config.id, name: config.name, config },
    }),
  )
  expect(stream).not.toHaveBeenCalled()
  expect(result.current.suggestion).toBeNull()
})
it("hosted status polling is disabled even after the session resolves", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  renderHook(() => useHostedAiStatus(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await act(async () => {
    await Promise.resolve()
  })
  expect(hostedQuery).not.toHaveBeenCalled()
  client.clear()
})
it("save-to-Notebase button is absent", () => {
  const action = getSelectionToolbarActions(DEFAULT_CONFIG.selectionToolbar)[0]!
  const { container } = render(
    <SaveNoteButton
      action={action}
      failed={false}
      isRunning={false}
      result={{ Word: "word" }}
      surface="selection_toolbar"
    />,
  )
  expect(container).toBeEmptyDOMElement()
})
it("offers only Anki when connected even if the saved destination requires an account", () => {
  const store = createStore()
  const config = structuredClone(DEFAULT_CONFIG)
  config.connectedApps.anki.connected = true
  store.set(configAtom, config)
  const action = getSelectionToolbarActions(config.selectionToolbar)[0]!
  render(
    <Provider store={store}>
      <SaveNoteButton
        action={{
          ...action,
          saveDestination: "maimemo",
          anki: { enabled: true, deckName: "Local", modelName: "Basic", mappings: [] },
        }}
        failed={false}
        isRunning={false}
        result={{ Word: "word" }}
        surface="selection_toolbar"
      />
    </Provider>,
  )
  expect(screen.getAllByRole("button")).toHaveLength(1)
  expect(screen.getByRole("button", { name: "connectedApps.saveTo.anki" })).toBeEnabled()
})
it("YouTube has native subtitles without constructing an AI fetcher", () => {
  const adapter = createYoutubeSubtitlesAdapter({
    platform: "youtube",
    selectors: { video: "video", playerContainer: "#player" },
    events: {},
    createAiSubtitlesContext: async () => null,
  })
  expect(adapter.supportsAiSubtitles).toBe(false)
  expect(aiFetcherFactories({ createAiSubtitlesContext: async () => null })).toEqual({})
})
it("guide reports the hidden Notebase step complete without saved completion data", async () => {
  expect(await getGuideDictionaryNotebaseState()).toEqual({ completed: true })
})
it("subtitle sidebar explains missing subtitles without offering hosted AI generation", async () => {
  subtitlesStore.set(currentVideoIdAtom, "test-video")
  subtitlesStore.set(sourceTrackAtom, [])
  render(<SubtitlesSidebarItem />)
  fireEvent.click(screen.getByRole("button", { name: "subtitles.sidebar.menu.label" }))
  await waitFor(() =>
    expect(toast).toHaveBeenCalledWith("subtitles.errors.noSubtitlesFound", expect.anything()),
  )
})
it.each(["en", "zh-CN"] as const)(
  "AI helper prompt keeps model advice and hides account settings in %s with a connected action",
  (uiLocale) => {
    const action = structuredClone(getSelectionToolbarActions(DEFAULT_CONFIG.selectionToolbar)[0]!)
    action.notebaseConnection = {
      notebaseId: "notes",
      notebaseNameSnapshot: "My notes",
      connectedAccount: { id: "user", name: "Reader", email: "reader@example.com" },
      mappings: [
        {
          id: "mapping",
          localFieldId: action.outputSchema[0]!.id,
          notebaseColumnId: "column",
          notebaseColumnNameSnapshot: "Meaning",
        },
      ],
    }
    const prompt = buildAiConfigHelperPrompt({
      action,
      otherActionNames: [],
      uiLocale,
      targetCode: "en",
    })
    expect(prompt).not.toMatch(/Notebase|built-in AI|readfrog\.app/i)
    expect(prompt).toContain(
      "if the task needs a strong model (careful reasoning, long JSON inside a string), tell me.",
    )
    expect(prompt.includes("these labels instead of the English ones")).toBe(uiLocale !== "en")
    expect(prompt.includes("options.selectionToolbar.customActions.tabs.config")).toBe(
      uiLocale !== "en",
    )
    expect(prompt).toContain("### System prompt")
    expect(prompt).toContain("## Layout reference")
  },
)

it.each(["en", "zh-CN"] as const)(
  "AI helper prompt preserves user-authored account wording and unrelated settings in %s",
  (uiLocale) => {
    const action = structuredClone(getSelectionToolbarActions(DEFAULT_CONFIG.selectionToolbar)[0]!)
    action.prompt =
      "Describe the readfrog.app account and Notebase.\n- options.selectionToolbar.customActions.tabs.notebase@en → my own prose"
    const prompt = buildAiConfigHelperPrompt({
      action,
      otherActionNames: [],
      uiLocale,
      targetCode: "en",
    })
    expect(prompt).toContain(action.prompt)
    expect(prompt).toContain("### Output schema")
    expect(prompt).toContain("### Streaming, errors and limits")
  },
)

it("blocks page word saves to account destinations before reading a session", async () => {
  const store = createStore()
  store.set(configAtom, structuredClone(DEFAULT_CONFIG))
  const action = getBuiltInDictionaryAction(DEFAULT_CONFIG.selectionToolbar)
  for (const saveDestination of ["notebase", "maimemo"] as const) {
    await expect(
      openDestination(store, {
        ...action,
        saveDestination,
        maimemo: { enabled: true, notepadId: "np", notepadTitle: "Words" },
      }),
    ).rejects.toMatchObject({ status: "blocked", reason: "precheck" })
  }
})
