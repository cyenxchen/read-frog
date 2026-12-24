import {
  CONNECTED_APPS_SECTION_ID,
  getConnectedAppCardId,
  CUSTOM_ACTION_NOTEBASE_SECTION_ID,
  SITE_INTROS_SECTION_ID,
} from "@/utils/navigation"
import { ACCOUNT_FEATURES_ENABLED } from "./flag"

export function shouldOpenInstallGuide(): boolean {
  return ACCOUNT_FEATURES_ENABLED
}

export const SHOW_ANALYTICS_PREFERENCE = ACCOUNT_FEATURES_ENABLED

export const HIDDEN_ACCOUNT_SECTION_IDS: ReadonlySet<string> = new Set(
  ACCOUNT_FEATURES_ENABLED
    ? []
    : [
        CUSTOM_ACTION_NOTEBASE_SECTION_ID,
        SITE_INTROS_SECTION_ID,
        "beta-experience",
        "cloud-sync",
        CONNECTED_APPS_SECTION_ID,
        getConnectedAppCardId("maimemo"),
        "built-in-ai-usage",
        "difficult-words-shortcut",
        "google-drive-sync",
        "selection-speak-shortcut",
        "selection-toolbar-note-suggestion",
        "subtitles-ai-quota",
        "translation-hub-shortcut",
      ],
)

export function isHiddenForkSearchItem({
  sectionId,
  route,
  betaFeatureId,
}: {
  sectionId?: string
  route: string
  betaFeatureId?: string
}) {
  return (
    (sectionId !== undefined && HIDDEN_ACCOUNT_SECTION_IDS.has(sectionId)) ||
    (!ACCOUNT_FEATURES_ENABLED &&
      (Boolean(betaFeatureId) ||
        route === "/pdf" ||
        route === "/ebooks" ||
        route === "/file-translation" ||
        route === "/help-and-community" ||
        route === "/chat" ||
        route === "/notebase" ||
        route === "/mcp" ||
        route === "/tts" ||
        route === "/usage" ||
        route === "/difficult-words")) ||
    (!SHOW_ANALYTICS_PREFERENCE &&
      (sectionId === "analytics" || route === "/advanced/other-settings"))
  )
}

export function isHiddenAccountPost(post: { type?: string } | null | undefined): boolean {
  return !ACCOUNT_FEATURES_ENABLED && post?.type === "promotion"
}

export const MISSING_SUBTITLES_MESSAGE_KEY = ACCOUNT_FEATURES_ENABLED
  ? "subtitles.sidebar.needsSubtitles"
  : "subtitles.errors.noSubtitlesFound"

export const PROVIDER_PROMOTIONS_ENABLED = ACCOUNT_FEATURES_ENABLED

export function shouldRegisterUninstallSurvey(): boolean {
  return ACCOUNT_FEATURES_ENABLED
}
