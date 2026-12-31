import { readFileSync, readdirSync } from "node:fs"
import { posix } from "node:path"
import { fileURLToPath } from "node:url"
import { isBuiltInAiProviderId } from "@read-frog/providers"
import { expect, it, vi } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { DEFAULT_PROVIDER_CONFIG } from "@/utils/constants/providers"
import { remapHiddenProviderRefs } from "../remap-hidden-providers"

vi.mock("../flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))

const ACCOUNT_SURFACE_MODULES = [
  "components/user-account-menu",
  "components/badges/upgrade-plan-badge",
  "components/badges/plan-badge",
  "components/llm-providers/use-hosted-ai-status",
  "components/custom-action/use-save-to-notebase",
  "hooks/use-review-due-count",
]

function importsAccountSurface(path: string, source: string): boolean {
  return Array.from(source.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?)["']([^"']+)["']/g)).some(
    (match) => {
      const specifier = match[1]!
      const resolved = specifier.startsWith("@/")
        ? specifier.slice(2)
        : specifier.startsWith(".")
          ? posix.normalize(posix.join(posix.dirname(path), specifier))
          : specifier
      const module = resolved.replace(/\.(?:ts|tsx|js|jsx)$/, "").replace(/\/index$/, "")
      return (
        module.startsWith("utils/auth/") ||
        module.startsWith("utils/orpc/") ||
        ACCOUNT_SURFACE_MODULES.some(
          (surface) => module === surface || module.startsWith(`${surface}/`),
        )
      )
    },
  )
}

it.each([
  [
    "resolved account plan",
    'import { useResolvedAccountPlan } from "@/components/user-account-menu/shared"',
  ],
  ["upgrade badge", 'import { UpgradePlanBadge } from "@/components/badges/upgrade-plan-badge"'],
  ["plan badge", 'import { PlanBadge } from "@/components/badges/plan-badge"'],
  [
    "hosted status",
    'import { useHostedAiStatus } from "@/components/llm-providers/use-hosted-ai-status"',
  ],
  [
    "Notebase save",
    'import { useSaveToNotebase } from "@/components/custom-action/use-save-to-notebase"',
  ],
  ["account menu", 'import { UserAccountMenuPopup } from "@/components/user-account-menu"'],
  ["relative account surface", 'import { PlanBadge } from "../../components/badges/plan-badge"'],
  ["dynamic account surface", 'const menu = import("@/components/user-account-menu")'],
])("detects a newly visible entry point through %s", (_name, source) => {
  expect(importsAccountSurface("entrypoints/new-page/index.tsx", source)).toBe(true)
})

it("does not classify unrelated imports as account surfaces", () => {
  expect(
    importsAccountSurface(
      "entrypoints/new-page/index.tsx",
      'import { configAtom } from "@/utils/atoms/config"',
    ),
  ).toBe(false)
})

// Every new upstream consumer needs an explicit decision about its fork entry point.
it("keeps the account-client import inventory reviewed", () => {
  const root = fileURLToPath(new URL("../../../", import.meta.url))
  const consumers = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.(?:ts|tsx)$/.test(path) && !path.includes("__tests__/"))
    .filter((path) => importsAccountSurface(path, readFileSync(`${root}/${path}`, "utf8")))
    .sort((a, b) => a.localeCompare(b))
  expect(
    consumers,
    "Check for a newly visible account entry point before updating this reviewed import allowlist.",
  ).toEqual([
    "components/badges/upgrade-plan-badge.tsx",
    "components/config-sync/config-sync-notices.tsx",
    "components/custom-action/custom-action-panel.tsx",
    "components/custom-action/save-note-button.tsx",
    "components/custom-action/save-to-notebase-dialog-host.tsx",
    "components/custom-action/use-save-note.ts",
    "components/custom-action/use-save-to-notebase.ts",
    "components/llm-providers/provider-selector.tsx",
    "components/llm-providers/use-built-in-ai-models.ts",
    "components/llm-providers/use-hosted-ai-provider-options.ts",
    "components/llm-providers/use-hosted-ai-status.ts",
    "components/llm-providers/use-llm-feature-statuses.ts",
    "components/note-suggestion/note-suggestion-card.tsx",
    "components/test-orpc.tsx",
    "components/ui/selection-popover/review-due-tab.tsx",
    "components/usage/ai-subtitles-usage/index.tsx",
    "components/usage/built-in-ai-usage/index.tsx",
    "components/usage/credit-pack-offer.tsx",
    "components/usage/manga-usage/index.tsx",
    "components/user-account-menu/index.ts",
    "components/user-account-menu/popup.tsx",
    "components/user-account-menu/shared.tsx",
    "components/user-account-menu/side-panel.tsx",
    "components/user-account-menu/sidebar.tsx",
    "entrypoints/background/background-stream.ts",
    "entrypoints/background/chat/call-preview.ts",
    "entrypoints/background/chat/hosted-model.ts",
    "entrypoints/background/chat/notebook-tools.ts",
    "entrypoints/background/chat/plan.ts",
    "entrypoints/background/chat/web-search.ts",
    "entrypoints/background/config-sync.ts",
    "entrypoints/background/connected-apps.ts",
    "entrypoints/background/difficult-words.ts",
    "entrypoints/background/extension-experiments.ts",
    "entrypoints/background/hosted-ai-status.ts",
    "entrypoints/background/manga/access.ts",
    "entrypoints/background/manga/index.ts",
    "entrypoints/background/manga/translate.ts",
    "entrypoints/background/notebase-pending-save.ts",
    "entrypoints/background/proxy-fetch.ts",
    "entrypoints/background/tts-synthesize.ts",
    "entrypoints/content-runtime/selection/difficult-words/card.tsx",
    "entrypoints/content-runtime/selection/difficult-words/session.ts",
    "entrypoints/content-runtime/selection/save-words/destinations.ts",
    "entrypoints/content-runtime/selection/save-words/note-room.ts",
    "entrypoints/options/app-sidebar/index.tsx",
    "entrypoints/options/app-sidebar/survey-nav-item.tsx",
    "entrypoints/options/app-sidebar/whats-new-footer.tsx",
    "entrypoints/options/pages/api-providers/language-detection/index.tsx",
    "entrypoints/options/pages/api-providers/providers-config/index.tsx",
    "entrypoints/options/pages/api-providers/providers-config/provider-config-form/index.tsx",
    "entrypoints/options/pages/api-providers/providers-config/provider-editor.tsx",
    "entrypoints/options/pages/custom-actions/action-config-form/notebase-connection-field.tsx",
    "entrypoints/options/pages/custom-actions/connected-apps/connected-apps-config.tsx",
    "entrypoints/options/pages/custom-actions/connected-apps/use-connected-apps.ts",
    "entrypoints/options/pages/difficult-words/index.tsx",
    "entrypoints/options/pages/difficult-words/levels-section.tsx",
    "entrypoints/options/pages/file-translation/library-section.tsx",
    "entrypoints/options/pages/gift/gift-dialog.tsx",
    "entrypoints/options/pages/gift/index.tsx",
    "entrypoints/options/pages/gift/use-gift-status.ts",
    "entrypoints/options/pages/notebase/index.tsx",
    "entrypoints/options/pages/preference/config/cloud-sync/index.tsx",
    "entrypoints/options/pages/text-to-speech/voice/index.tsx",
    "entrypoints/options/pages/usage/signed-in-browsers/index.tsx",
    "entrypoints/options/pages/usage/usage-card.tsx",
    "entrypoints/popup/app.tsx",
    "entrypoints/popup/components/ai-smart-context/index.tsx",
    "entrypoints/popup/components/ai-smart-context/notice.ts",
    "entrypoints/popup/components/payment-due-notice.tsx",
    "entrypoints/popup/components/popup-tiles/difficult-words-tile.tsx",
    "entrypoints/popup/components/providers-field.tsx",
    "entrypoints/popup/components/usage-ring/index.tsx",
    "entrypoints/sidepanel/app.tsx",
    "entrypoints/sidepanel/chat/chat-tool.tsx",
    "entrypoints/sidepanel/chat/review-summary.tsx",
    "entrypoints/sidepanel/chat/use-composer-images.ts",
    "entrypoints/sidepanel/components/rail.tsx",
    "entrypoints/sidepanel/review/review-tool.tsx",
    "entrypoints/sidepanel/review/use-review-progress.ts",
    "entrypoints/subtitles.content/ui/subtitles-settings-panel/components/request-ai-subtitles-item.tsx",
    "entrypoints/subtitles.content/ui/subtitles-settings-panel/components/use-ai-subtitles-row-hint.ts",
    "hooks/use-latest-blog-post-query.ts",
    "hooks/use-maimemo-connected.ts",
    "hooks/use-manga-access.ts",
    "hooks/use-review-due-count.ts",
    "utils/auth/api-session.ts",
    "utils/auth/background-auth-client.ts",
    "utils/auth/signed-in-browsers.ts",
    "utils/blog.ts",
    "utils/config-sync/transport.ts",
    "utils/credit-packs.ts",
    "utils/hosted-ai/diagnostics.ts",
    "utils/hosted-ai/quota-wall-experiment.ts",
    "utils/hosted-ai/upgrade-plan.ts",
    "utils/notebase/linked-notebase.ts",
    "utils/orpc/background-client.ts",
    "utils/orpc/client.ts",
    "utils/subtitles/ai/access-guard.ts",
    "utils/subtitles/ai/request-ai-subtitles.ts",
    "utils/survey-prompt.ts",
  ])
})

it("leaves only the parked note-suggestion ID in defaults with a usable LLM", () => {
  const config = structuredClone(DEFAULT_CONFIG)
  config.providersConfig.push({
    ...structuredClone(DEFAULT_PROVIDER_CONFIG.openai),
    enabled: true,
    apiKey: "test-key",
  })
  const remapped = remapHiddenProviderRefs(config)
  const hiddenPaths: string[] = []
  function visit(value: unknown, path: string[]) {
    if (typeof value === "string" && isBuiltInAiProviderId(value)) {
      hiddenPaths.push(path.join("."))
    } else if (value && typeof value === "object") {
      Object.entries(value).forEach(([key, child]) => visit(child, [...path, key]))
    }
  }
  visit(remapped, [])
  expect(hiddenPaths).toEqual(["selectionToolbar.noteSuggestion.providerId"])
})
