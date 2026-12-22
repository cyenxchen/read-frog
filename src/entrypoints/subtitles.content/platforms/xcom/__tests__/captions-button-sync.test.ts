// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { configAtom } from "@/utils/atoms/config"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { XCOM_PLAYER_CONTAINER_ATTRIBUTE } from "@/utils/constants/subtitles"
import { subtitlesStore, subtitlesVisibleAtom } from "../../../atoms"
import { syncWithXcomCaptionsButton } from "../captions-button-sync"

const toggle = vi.fn<(enabled: boolean) => void>()

const NEW_ICON = `<svg data-icon="icon-closed-caption-off"><path d="m7.7 17.7"></path></svg>`
const OLD_ICON = `<svg><path d="M5.747 12c-1.872 0-3.258 1.42-3.258 3.22v.02z"></path></svg>`

class FakeTracks extends EventTarget {
  constructor(readonly track: { kind: string; mode: string }) {
    super()
  }

  *[Symbol.iterator]() {
    yield this.track
  }
}

let listeners: Record<string, (event: any) => void>
let tracks: FakeTracks
let stop: () => void

function renderPlayer(icon = NEW_ICON) {
  document.body.innerHTML = `
    <div ${XCOM_PLAYER_CONTAINER_ATTRIBUTE}="true">
      <video></video>
      <button id="captions">${icon}</button>
      <button id="mute"><svg data-icon="icon-volume"></svg></button>
    </div>
    <button id="elsewhere">${icon}</button>
    <textarea></textarea>
  `
  Object.defineProperty(document.querySelector("video")!, "textTracks", { value: tracks })
}

const byId = (id: string) => document.getElementById(id)!

function setMode(mode: string) {
  tracks.track.mode = mode
  tracks.dispatchEvent(new Event("change"))
}

// jsdom cannot dispatch a trusted event, so the listeners are called with one.
function click(target: Element) {
  listeners.click!({ isTrusted: true, target })
}

function pressKey(target: Element = document.body) {
  listeners.keydown!({ isTrusted: true, key: "c", code: "KeyC", target })
}

function setHidesNativeCaptions(hideNativeCaptions: boolean) {
  subtitlesStore.set(configAtom, {
    ...DEFAULT_CONFIG,
    videoSubtitles: { ...DEFAULT_CONFIG.videoSubtitles, hideNativeCaptions },
  })
}

describe("syncWithXcomCaptionsButton", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    toggle.mockReset()
    toggle.mockImplementation((enabled) => subtitlesStore.set(subtitlesVisibleAtom, enabled))
    subtitlesStore.set(subtitlesVisibleAtom, false)
    setHidesNativeCaptions(true)
    tracks = new FakeTracks({ kind: "subtitles", mode: "disabled" })
    renderPlayer()
    listeners = {}
    vi.spyOn(window, "addEventListener").mockImplementation((type: string, listener: any) => {
      listeners[type] = listener
    })
    stop = syncWithXcomCaptionsButton({ toggleSubtitlesManually: toggle })
  })

  afterEach(() => {
    stop()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it.each([
    ["the current player", NEW_ICON],
    ["the older player", OLD_ICON],
  ])("follows the button of %s on and off", (_name, icon) => {
    renderPlayer(icon)
    click(byId("captions").querySelector("svg")!)
    setMode("showing")
    expect(toggle.mock.calls).toEqual([[true]])

    click(byId("captions"))
    setMode("disabled")
    expect(toggle.mock.calls).toEqual([[true], [false]])
  })

  it("turns both off when X, its track hidden under ours, takes the press as turning on", () => {
    subtitlesStore.set(subtitlesVisibleAtom, true)
    tracks.track.mode = "hidden"
    const pressedAgain = vi.fn<() => void>(() => setMode("disabled"))
    byId("captions").addEventListener("click", pressedAgain)

    click(byId("captions"))
    setMode("showing")
    vi.advanceTimersByTime(1000)

    expect(toggle.mock.calls).toEqual([[false]])
    expect(pressedAgain).toHaveBeenCalledOnce()
    expect(tracks.track.mode).toBe("disabled")
  })

  it("sees that press though our fetcher hides the track again first", () => {
    subtitlesStore.set(subtitlesVisibleAtom, true)
    tracks.track.mode = "hidden"
    tracks.addEventListener("change", () => {
      tracks.track.mode = "hidden"
    })

    click(byId("captions"))
    setMode("showing")

    expect(toggle.mock.calls).toEqual([[false]])
  })

  it("turns X's captions off itself when pressing again does not", () => {
    subtitlesStore.set(subtitlesVisibleAtom, true)
    click(byId("captions"))
    setMode("showing")
    vi.advanceTimersByTime(1000)

    expect(tracks.track.mode).toBe("disabled")
  })

  it("leaves both on when X's captions are turned on next to ours", () => {
    setHidesNativeCaptions(false)
    subtitlesStore.set(subtitlesVisibleAtom, true)
    click(byId("captions"))
    setMode("showing")
    vi.advanceTimersByTime(1000)

    expect(toggle).not.toHaveBeenCalled()
    expect(tracks.track.mode).toBe("showing")
  })

  it("follows the C key, and repeats it to turn X's captions off", () => {
    pressKey()
    setMode("showing")
    expect(toggle.mock.calls).toEqual([[true]])

    tracks.track.mode = "hidden"
    const pressedAgain = vi.fn<(event: KeyboardEvent) => void>()
    document.body.addEventListener("keydown", pressedAgain, { once: true })
    pressKey()
    setMode("showing")
    vi.advanceTimersByTime(1000)

    expect(toggle.mock.calls).toEqual([[true], [false]])
    expect(pressedAgain.mock.calls[0]?.[0].code).toBe("KeyC")
  })

  it.each([
    ["nothing pressed", () => {}],
    ["another button", () => click(byId("mute"))],
    ["another player's button", () => click(byId("elsewhere"))],
    ["typing in a reply", () => pressKey(document.querySelector("textarea")!)],
    ["a press the player ignored", () => (click(byId("captions")), vi.advanceTimersByTime(1500))],
    ["a session that ended", () => (click(byId("captions")), stop())],
  ])("ignores a change after %s", (_name, act) => {
    act()
    setMode("showing")

    expect(toggle).not.toHaveBeenCalled()
  })
})
