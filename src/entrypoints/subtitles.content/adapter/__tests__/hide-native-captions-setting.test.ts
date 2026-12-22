// @vitest-environment jsdom
import type { Config } from "@/types/config/config"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { configAtom } from "@/utils/atoms/config"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { subtitlesStore } from "../../atoms"
import { NativeCaptions } from "../native-captions"
import { watchHideNativeCaptionsSetting } from "../native-captions-setting"

const hideTracks = vi.fn<() => void>()
const showTracks = vi.fn<() => void>()

let stop: () => void
let captions: NativeCaptions

function configWith(hideNativeCaptions: boolean): Config {
  return {
    ...DEFAULT_CONFIG,
    videoSubtitles: { ...DEFAULT_CONFIG.videoSubtitles, hideNativeCaptions },
  }
}

function captionsDisplay() {
  return getComputedStyle(document.querySelector(".native")!).display
}

describe("hideNativeCaptions setting", () => {
  beforeEach(() => {
    hideTracks.mockReset()
    document.body.innerHTML = `<div class="native"></div>`
    subtitlesStore.set(configAtom, configWith(true))
    stop = watchHideNativeCaptionsSetting()
    captions = new NativeCaptions({
      config: { selectors: { nativeSubtitles: ".native" } } as any,
      getFetcher: () =>
        ({ hideNativeSubtitles: hideTracks, showNativeSubtitles: showTracks }) as any,
    })
  })

  afterEach(() => {
    captions.showNativeSubtitles()
    stop()
  })

  it("hides the player's captions while ours are on, by default", () => {
    expect(DEFAULT_CONFIG.videoSubtitles.hideNativeCaptions).toBe(true)

    captions.hideNativeSubtitles()
    expect(captionsDisplay()).toBe("none")
    expect(hideTracks).toHaveBeenCalledOnce()

    captions.showNativeSubtitles()
    expect(captionsDisplay()).toBe("block")
  })

  it("leaves the player's captions alone with the setting off", () => {
    subtitlesStore.set(configAtom, configWith(false))

    captions.hideNativeSubtitles()

    expect(captionsDisplay()).toBe("block")
    expect(hideTracks).not.toHaveBeenCalled()
  })

  it("applies a change while subtitles are on", () => {
    captions.hideNativeSubtitles()

    subtitlesStore.set(configAtom, configWith(false))
    expect(captionsDisplay()).toBe("block")

    subtitlesStore.set(configAtom, configWith(true))
    expect(captionsDisplay()).toBe("none")
  })
})
