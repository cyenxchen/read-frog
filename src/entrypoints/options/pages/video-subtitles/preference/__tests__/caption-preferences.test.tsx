// @vitest-environment jsdom

import type { Config } from "@/types/config/config"
import { fireEvent, render, within } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { expect, it, vi } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { PreferenceSection } from ".."

const setVideoSubtitles = vi.fn<(patch: Partial<Config["videoSubtitles"]>) => void>()

vi.mock("@/utils/atoms/config", async () => {
  const { atom } = await import("jotai")
  return {
    configFieldsAtomMap: {
      videoSubtitles: atom(
        () => DEFAULT_CONFIG.videoSubtitles,
        (_get, _set, patch: Partial<Config["videoSubtitles"]>) => setVideoSubtitles(patch),
      ),
    },
  }
})

vi.mock("../word-lookup-action-item", () => ({
  WordLookupActionItem: () => null,
}))

it("writes track language preference and native caption visibility independently", () => {
  const { container } = render(
    <MemoryRouter>
      <PreferenceSection />
    </MemoryRouter>,
  )
  const language = within(
    container.querySelector<HTMLElement>("#subtitles-prefer-language-matched-track")!,
  ).getByRole("switch")
  const native = within(
    container.querySelector<HTMLElement>("#subtitles-hide-native-captions")!,
  ).getByRole("switch")

  expect(language).not.toBeChecked()
  expect(native).toBeChecked()
  fireEvent.click(language)
  fireEvent.click(native)

  expect(setVideoSubtitles.mock.calls).toEqual([
    [{ preferLanguageMatchedTrack: true }],
    [{ hideNativeCaptions: false }],
  ])
})
