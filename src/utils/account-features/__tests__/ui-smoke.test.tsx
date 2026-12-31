// @vitest-environment jsdom
import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { MemoryRouter } from "react-router"
import { afterEach, expect, it, vi } from "vitest"
import { browser } from "#imports"
import SideApp from "@/entrypoints/content-runtime/side/app"
import { AppSidebar } from "@/entrypoints/options/app-sidebar"
import { ReadAndTranslateNav } from "@/entrypoints/options/app-sidebar/read-and-translate-nav"
import { SettingsNav } from "@/entrypoints/options/app-sidebar/settings-nav"
import { ToolsNav } from "@/entrypoints/options/app-sidebar/tools-nav"
import { commandPaletteOpenAtom } from "@/entrypoints/options/command-palette/atoms"
import { SEARCH_ITEMS } from "@/entrypoints/options/command-palette/search-items"
import { SettingsSearch } from "@/entrypoints/options/command-palette/settings-search"
import { OtherSettingsPage } from "@/entrypoints/options/pages/advanced/other-settings"
import { SimpleModePage } from "@/entrypoints/options/pages/advanced/simple-mode"
import { ApiProvidersPage } from "@/entrypoints/options/pages/api-providers"
import { ActionEditorTabs } from "@/entrypoints/options/pages/custom-actions/action-config-form/editor-tabs"
import { ConnectedAppsConfig } from "@/entrypoints/options/pages/custom-actions/connected-apps/connected-apps-config"
import { BetaExperienceSection } from "@/entrypoints/options/pages/preference/beta-experience"
import { ConfigManagementSection } from "@/entrypoints/options/pages/preference/config"
import { ManualSyncPage } from "@/entrypoints/options/pages/preference/config/manual-sync"
import { ActionsSection } from "@/entrypoints/options/pages/selection-toolbar/actions"
import { ShortcutsPage } from "@/entrypoints/options/pages/shortcuts"
import { VideoSubtitlesPage } from "@/entrypoints/options/pages/video-subtitles"
import Popup from "@/entrypoints/popup/app"
import { MoreMenu } from "@/entrypoints/popup/components/more-menu"
import { SidePanelRail } from "@/entrypoints/sidepanel/components/rail"
import { SIDE_PANEL_TOOLS } from "@/entrypoints/sidepanel/tools"
import { configAtom } from "@/utils/atoms/config"
import { lastMangaAccessAtom } from "@/utils/atoms/manga-access"
import * as blog from "@/utils/blog"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { CUSTOM_ACTION_NOTEBASE_SECTION_ID } from "@/utils/navigation"

vi.mock("../flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))
// ProductNav uses the real locale resolver; Vitest cannot load its YAML resources.
vi.mock("@/utils/i18n/resources", async () =>
  vi.importActual<typeof import("@/utils/i18n/locales")>("@/utils/i18n/locales"),
)
vi.mock("@/components/user-account-menu", () => ({
  UserAccountMenuPopup: () => <button type="button">Account menu</button>,
  UserAccountMenuSidePanel: () => <button type="button">Account menu</button>,
  UserAccountMenuSidebar: () => <button type="button">Account menu</button>,
}))
vi.mock("@/components/user-account-menu/shared", () => ({ useResolvedAccountPlan: () => null }))
vi.mock("@/components/providers/theme-provider", () => ({ useTheme: () => ({ theme: "light" }) }))
vi.mock("@/components/llm-providers/use-hosted-ai-status", () => ({
  useHostedAiStatus: () => ({ status: undefined, isPending: false, isError: false }),
}))
vi.mock("@/components/ui/base-ui/sidebar", () => {
  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  return Object.fromEntries(
    [
      "Sidebar",
      "SidebarHeader",
      "SidebarContent",
      "SidebarFooter",
      "SidebarGroup",
      "SidebarGroupLabel",
      "SidebarGroupContent",
      "SidebarMenu",
      "SidebarMenuItem",
      "SidebarMenuButton",
      "SidebarMenuSub",
      "SidebarMenuSubItem",
      "SidebarMenuSubButton",
    ].map((key) => [key, Box]),
  )
})
vi.mock("@/entrypoints/options/app-sidebar/collapse-toggle", () => ({ CollapseToggle: () => null }))
vi.mock("@/entrypoints/options/pages/api-providers/providers-config/add-provider-dialog", () => ({
  default: () => null,
}))
vi.mock("@/entrypoints/options/pages/api-providers/providers-config/provider-config-form", () => ({
  ProviderConfigForm: () => <p>Own provider editor</p>,
}))
vi.mock("@/entrypoints/options/pages/api-providers/providers-config/provider-editor", () => ({
  BuiltInProviderEditor: { Provider: () => <p>Hosted editor</p> },
  ProviderEditor: {},
}))
vi.mock("@/entrypoints/options/pages/api-providers/ai-content-aware", () => ({
  AIContentAwareConfig: () => null,
}))
vi.mock("@/entrypoints/options/pages/api-providers/feature-providers", () => ({
  FeatureProvidersConfig: () => null,
}))
vi.mock("@/entrypoints/options/pages/api-providers/language-detection", () => ({
  LanguageDetectionConfig: () => null,
}))
vi.mock("@/entrypoints/options/pages/video-subtitles/preference", () => ({
  PreferenceSection: () => <p>Subtitle preferences</p>,
}))
vi.mock("@/entrypoints/options/pages/video-subtitles/cache", () => ({ CacheSection: () => null }))
vi.mock("@/entrypoints/options/pages/video-subtitles/custom-prompts", () => ({
  CustomPromptsSection: () => null,
}))
vi.mock("@/entrypoints/options/pages/video-subtitles/subtitles-queue", () => ({
  SubtitlesQueueSection: () => null,
}))
vi.mock("@/entrypoints/options/pages/video-subtitles/subtitles-style", () => ({
  SubtitlesStyleSection: () => null,
}))
vi.mock("@/entrypoints/options/pages/selection-toolbar/actions/note-suggestion-items", () => ({
  NoteSuggestionItems: () => <p>Note suggestion</p>,
}))
vi.mock("@/entrypoints/options/pages/custom-actions/action-config-form/action-editor", () => ({
  useActionEditor: () => ({ state: { form: { store: {} } } }),
}))
vi.mock("@tanstack/react-store", () => ({
  useSelector: (_store: unknown, select: (state: unknown) => unknown) =>
    select({ fieldMeta: {}, values: { outputSchema: [] } }),
}))
vi.mock("@/components/ui/base-ui/command", () => {
  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  return Object.fromEntries(
    [
      "Command",
      "CommandDialog",
      "CommandEmpty",
      "CommandGroup",
      "CommandInput",
      "CommandItem",
      "CommandList",
    ].map((key) => [key, Box]),
  )
})
vi.mock("@iconify/react", () => ({ Icon: () => null, addCollection: () => {} }))
vi.mock("@/entrypoints/popup/components/ai-smart-context", () => ({ AISmartContext: () => null }))
vi.mock("@/entrypoints/popup/components/always-translate", () => ({ AlwaysTranslate: () => null }))
vi.mock("@/entrypoints/popup/components/language-options-selector", () => ({ default: () => null }))
vi.mock("@/entrypoints/popup/components/node-translation-hotkey-selector", () => ({
  default: () => null,
}))
vi.mock("@/entrypoints/popup/components/providers-field", () => ({ default: () => null }))
vi.mock("@/entrypoints/popup/components/site-control-toggle", () => ({
  SiteControlToggle: () => null,
}))
vi.mock("@/entrypoints/popup/components/store-review-prompt", () => ({
  StoreReviewPrompt: () => null,
}))
vi.mock("@/entrypoints/popup/components/translate-button", () => ({ default: () => null }))
vi.mock("@/entrypoints/popup/components/translate-prompt-selector", () => ({ default: () => null }))
vi.mock("@/entrypoints/popup/components/usage-ring", () => ({
  UsageRing: () => <button type="button">Hosted quota ring</button>,
}))
vi.mock("@/entrypoints/popup/components/translation-mode-selector", () => ({ default: () => null }))
vi.mock("@/entrypoints/content-runtime/side/main", () => ({ shadowWrapper: document.body }))
vi.mock("@/entrypoints/content-runtime/side/components/floating-button", () => ({
  default: () => null,
}))

const clients: QueryClient[] = []
function mount(element: ReactNode, cachedPostType?: string) {
  const store = createStore()
  store.set(configAtom, {
    ...structuredClone(DEFAULT_CONFIG),
    providersConfig: [],
    uiLanguage: "en",
  })
  store.set(lastMangaAccessAtom, true)
  store.set(commandPaletteOpenAtom, true)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  clients.push(client)
  if (cachedPostType) {
    client.setQueryData(["last-viewed-blog-date"], null)
    client.setQueryData(["latest-blog-post", "en", null], {
      type: cachedPostType,
      title: "Ordinary update",
      url: "/blog/update",
      date: new Date("2026-11-13T00:00:00Z"),
    })
  }
  return render(
    <QueryClientProvider client={client}>
      <Provider store={store}>
        <MemoryRouter initialEntries={["/page-translation"]}>{element}</MemoryRouter>
      </Provider>
    </QueryClientProvider>,
  )
}
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  clients.splice(0).forEach((client) => client.clear())
})

it("does not mount the hosted quota ring or account menus", () => {
  mount(
    <>
      <Popup />
      <AppSidebar />
      <SidePanelRail
        tools={SIDE_PANEL_TOOLS}
        activeToolId="translate"
        onToolChange={() => {}}
        side="right"
      />
    </>,
  )
  expect(screen.queryAllByText("Account menu")).toHaveLength(0)
  expect(screen.queryByText("Hosted quota ring")).not.toBeInTheDocument()
  expect(screen.getByText("popup.options")).toBeInTheDocument()
})
it("sidebar hides the Product group, Roadmap and Help & Community", () => {
  mount(<AppSidebar />)
  expect.soft(screen.queryByText("options.ebooks.title")).not.toBeInTheDocument()
  expect.soft(screen.queryByText("options.sidebar.learn")).not.toBeInTheDocument()
  expect.soft(screen.queryByText("options.notebase.title")).not.toBeInTheDocument()
  expect.soft(screen.queryByText("options.mcp.title")).not.toBeInTheDocument()
  expect.soft(screen.queryByText("options.sidebar.product")).not.toBeInTheDocument()
  expect.soft(screen.queryByText("options.product.roadmap")).not.toBeInTheDocument()
  expect.soft(screen.queryByText("options.helpAndCommunity.title")).not.toBeInTheDocument()
  expect(screen.getByText("options.sidebar.readAndTranslate")).toBeInTheDocument()
})
it("command palette offers no Product, Roadmap or Help & Community destinations", () => {
  mount(<SettingsSearch />)
  for (const titleKey of [
    "options.sidebar.product",
    "options.ebooks.library.title",
    "options.product.roadmap",
    "options.helpAndCommunity.title",
    ...SEARCH_ITEMS.filter((item) =>
      ["/help-and-community", "/notebase", "/mcp"].includes(item.route),
    ).map((item) => item.titleKey),
  ]) {
    expect(screen.queryByText(titleKey)).not.toBeInTheDocument()
  }
  expect(
    screen.getByText("options.translation.preference.translationMode.title"),
  ).toBeInTheDocument()
})
it("config management hides Google Drive sync and offers local config tools", () => {
  mount(<ConfigManagementSection />)
  expect(screen.getByRole("link", { name: /manualSyncPage\.title/ })).toHaveAttribute(
    "href",
    "/preference/manual-sync",
  )
  mount(<ManualSyncPage />)

  expect(screen.queryByText("options.preference.config.googleDrive.title")).not.toBeInTheDocument()
  expect(
    screen.getByRole("button", { name: "options.preference.config.manualSync.import" }),
  ).toBeVisible()
  expect(
    screen.getByRole("button", { name: "options.preference.config.manualSync.export" }),
  ).toBeVisible()
  expect(
    screen.getByRole("link", { name: /options\.preference\.config\.backup\.title/ }),
  ).toBeVisible()
})
it("command palette hides Google Drive sync and offers manual config sync", () => {
  mount(<SettingsSearch />)

  expect(screen.queryByText("options.preference.config.googleDrive.title")).not.toBeInTheDocument()
  expect(screen.getByText("options.preference.config.manualSync.title")).toBeInTheDocument()
})
it("hides retired fork features and server-backed pages from settings, sidebar and popup", () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  clients.push(client)
  client.setQueryData(["difficultWordsAccess", true], "unknown")
  client.setQueryData(["difficultWordsAccess", false], "unknown")
  const store = createStore()
  store.set(configAtom, {
    ...structuredClone(DEFAULT_CONFIG),
    providersConfig: [],
    uiLanguage: "en",
  })

  render(
    <QueryClientProvider client={client}>
      <Provider store={store}>
        <MemoryRouter initialEntries={["/page-translation"]}>
          <SettingsNav />
          <BetaExperienceSection />
          <OtherSettingsPage />
          <ReadAndTranslateNav />
          <ToolsNav />
          <Popup />
          <ActionsSection />
          <ShortcutsPage />
          <SimpleModePage />
        </MemoryRouter>
      </Provider>
    </QueryClientProvider>,
  )

  for (const title of [
    "options.usage.title",
    "options.preference.betaExperience.title",
    "options.preference.betaExperience.features.sidePanel.title",
    "options.advanced.otherSettings.title",
    "options.advanced.otherSettings.userExperience.analytics.title",
    "options.tools.translationHub",
    "Translation Hub button",
    "options.tts.title",
    "options.simpleMode.features.selectionToolbar.speak.title",
    "options.simpleMode.features.selectionToolbar.translate.noteSuggestion.title",
    "options.simpleMode.features.translationHub.title",
    "options.difficultWords.title",
    "difficultWords.scan",
    "options.shortcuts.difficultWords.title",
    "options.simpleMode.tips.title",
    "options.simpleMode.tips.siteIntros.title",
  ]) {
    expect.soft(screen.queryByText(title)).not.toBeInTheDocument()
  }
  expect(screen.getByText("options.apiProviders.title")).toBeVisible()
  expect(
    screen.getAllByText("options.simpleMode.features.selectionToolbar.translate.title").length,
  ).toBeGreaterThan(0)
})
it("hides retired fork features from settings search", () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  clients.push(client)
  client.setQueryData(["difficultWordsAccess", true], "unknown")
  const store = createStore()
  store.set(configAtom, {
    ...structuredClone(DEFAULT_CONFIG),
    providersConfig: [],
    uiLanguage: "en",
  })
  store.set(lastMangaAccessAtom, true)
  store.set(commandPaletteOpenAtom, true)

  render(
    <QueryClientProvider client={client}>
      <Provider store={store}>
        <MemoryRouter initialEntries={["/page-translation"]}>
          <SettingsSearch />
        </MemoryRouter>
      </Provider>
    </QueryClientProvider>,
  )

  for (const title of [
    "options.usage.title",
    "options.apiProviders.builtInAiUsage.title",
    "options.videoSubtitles.aiQuota.title",
    "options.preference.betaExperience.title",
    "options.preference.betaExperience.features.sidePanel.title",
    "options.advanced.otherSettings.userExperience.analytics.title",
    "options.floatingButton.clickAction.title",
    "options.shortcuts.translationHub.title",
    "options.shortcuts.selectionSpeak.title",
    "options.shortcuts.difficultWords.title",
    "options.difficultWords.enable.title",
    "options.tts.voice.readFrog.title",
    "options.tts.speech.rate.title",
    "options.simpleMode.tips.siteIntros.title",
  ]) {
    expect.soft(screen.queryByText(title)).not.toBeInTheDocument()
  }
  expect(screen.getByText("options.preference.config.manualSync.title")).toBeVisible()
})
it("API Providers hides hosted cards, editor and usage, keeping own-provider editing", () => {
  mount(<ApiProvidersPage />)
  expect(screen.queryByText("Hosted editor")).not.toBeInTheDocument()
  expect(screen.queryByText("options.apiProviders.builtInProvider")).not.toBeInTheDocument()
  expect(screen.getByText("Own provider editor")).toBeInTheDocument()
})
it("Video Subtitles keeps preferences without AI quota", () => {
  mount(<VideoSubtitlesPage />)
  expect(screen.getByText("Subtitle preferences")).toBeInTheDocument()
})
it("shows the local Anki card without an account connection", () => {
  const { container } = mount(<ConnectedAppsConfig />)
  expect(container.querySelector("#connected-apps-anki")).toBeInTheDocument()
  expect(container.querySelector("#connected-apps-maimemo")).not.toBeInTheDocument()
})
it("action editor keeps config without mounting Notebase, including retained connections", () => {
  mount(<ActionEditorTabs config={<p>Action config</p>} save={<p>Notebase connection</p>} />)
  expect(screen.getByText("Action config")).toBeInTheDocument()
  expect(screen.queryByText("Notebase connection")).not.toBeInTheDocument()
  expect(screen.queryByRole("tab")).not.toBeInTheDocument()
})
it("toolbar settings hide note suggestion", () => {
  mount(<ActionsSection />)
  expect(screen.queryByText("Note suggestion")).not.toBeInTheDocument()
  expect(
    screen.getByText("options.simpleMode.features.selectionToolbar.translate.title"),
  ).toBeInTheDocument()
})
it("command palette hides all account sections while keeping ordinary settings", () => {
  mount(<SettingsSearch />)
  for (const sectionId of [
    CUSTOM_ACTION_NOTEBASE_SECTION_ID,
    "built-in-ai-usage",
    "selection-toolbar-note-suggestion",
    "subtitles-ai-quota",
    "difficult-words-levels",
    "connected-apps-maimemo",
    "cloud-sync",
  ]) {
    const item = SEARCH_ITEMS.find((entry) => entry.sectionId === sectionId)!
    expect(screen.queryByText(item.titleKey)).not.toBeInTheDocument()
  }
  expect(
    screen.getByText("options.translation.preference.translationMode.title"),
  ).toBeInTheDocument()
})
it("hides the PDF options page, search entries and PDF viewer button", () => {
  Object.defineProperty(document, "contentType", { configurable: true, value: "application/pdf" })
  try {
    mount(
      <>
        <ReadAndTranslateNav />
        <SettingsSearch />
        <SideApp portalContainer={document.body} />
      </>,
    )
    expect.soft(screen.queryByText("options.pdf.title")).not.toBeInTheDocument()
    expect.soft(screen.queryByText("options.pdf.translate.title")).not.toBeInTheDocument()
    expect.soft(screen.queryByText("options.pdf.read.title")).not.toBeInTheDocument()
    expect.soft(screen.queryByText("options.pdf.read.viewerButton.title")).not.toBeInTheDocument()
    expect(screen.queryByTestId("pdf-viewer-button")).not.toBeInTheDocument()
  } finally {
    Reflect.deleteProperty(document, "contentType")
  }
})
it("hides What's New from the sidebar and popup even with a cached update", async () => {
  vi.spyOn(browser.i18n, "getUILanguage").mockReturnValue("en")
  mount(
    <>
      <AppSidebar />
      <MoreMenu />
    </>,
    "update",
  )
  expect.soft(screen.queryByText("options.whatsNew.title")).not.toBeInTheDocument()
  expect.soft(screen.queryByText("Ordinary update")).not.toBeInTheDocument()
  expect.soft(screen.queryByText("popup.blog.notification")).not.toBeInTheDocument()

  const trigger = screen.getByRole("button", { name: /popup\.more\.title/ })
  fireEvent.pointerDown(trigger)
  fireEvent.click(trigger)
  expect(await screen.findByRole("menuitem", { name: "popup.more.tutorial" })).toBeInTheDocument()
  expect(screen.queryByRole("menuitem", { name: "options.whatsNew.title" })).not.toBeInTheDocument()
})
it("does not fetch the official blog or read its notification state on a cold start", () => {
  const fetchPost = vi.spyOn(blog, "getLatestBlogDate").mockResolvedValue(null)
  const readDate = vi.spyOn(blog, "getLastViewedBlogDate").mockResolvedValue(null)
  mount(
    <>
      <AppSidebar />
      <MoreMenu />
    </>,
  )
  expect(fetchPost).not.toHaveBeenCalled()
  expect(readDate).not.toHaveBeenCalled()
})

it("keeps local translation navigation without requesting manga access", () => {
  mount(<ReadAndTranslateNav />)
  expect.soft(screen.queryByText("options.manga.title")).not.toBeInTheDocument()
  expect.soft(clients[0]!.getQueryCache().findAll({ queryKey: ["mangaAccess"] })).toHaveLength(0)
  for (const name of ["translation", "videoSubtitles", "inputTranslation"]) {
    expect(screen.getByText(`options.${name}.title`)).toBeVisible()
  }
})
