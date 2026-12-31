import { expect, it, vi } from "vitest"
import { listedFeatures } from "@/utils/features"
import { CUSTOM_ACTION_NOTEBASE_SECTION_ID, SITE_INTROS_SECTION_ID } from "@/utils/navigation"
import { HIDDEN_ACCOUNT_SECTION_IDS, isHiddenForkSearchItem } from "../ui-policy"

vi.mock("../flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))
// Simulate upstream renaming the navigation target: its fork policy must follow.
vi.mock("@/utils/navigation", () => ({
  CONNECTED_APPS_SECTION_ID: "connected-apps",
  getConnectedAppCardId: (app: string) => "connected-apps-" + app,
  CUSTOM_ACTION_NOTEBASE_SECTION_ID: "renamed-notebase-section",
  SITE_INTROS_SECTION_ID: "renamed-site-intros-section",
}))

it("hides the current navigation target even when upstream renames it", () => {
  expect(HIDDEN_ACCOUNT_SECTION_IDS.has(CUSTOM_ACTION_NOTEBASE_SECTION_ID)).toBe(true)
  expect(HIDDEN_ACCOUNT_SECTION_IDS.has(SITE_INTROS_SECTION_ID)).toBe(true)
  expect(HIDDEN_ACCOUNT_SECTION_IDS.has("selection-toolbar-note-suggestion")).toBe(true)
  expect(HIDDEN_ACCOUNT_SECTION_IDS.has("connected-apps-anki")).toBe(false)
  for (const id of ["cloud-sync", "connected-apps", "connected-apps-maimemo"]) {
    expect(HIDDEN_ACCOUNT_SECTION_IDS.has(id)).toBe(true)
  }
  expect(HIDDEN_ACCOUNT_SECTION_IDS.has("subtitles-ai-quota")).toBe(true)
})

it("keeps manga out of simple mode and search even with a cached grant", () => {
  expect.soft(listedFeatures(true)).not.toContain("manga")
  for (const route of ["/manga", "/manga/sites"]) {
    expect.soft(isHiddenForkSearchItem({ route })).toBe(true)
  }
  expect(isHiddenForkSearchItem({ route: "/advanced/site-rules" })).toBe(false)
})
