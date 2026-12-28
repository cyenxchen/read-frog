// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://www.youtube.com/watch?v=aqz-KE-bpKQ" }
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { injectPlayerApi } from "@/entrypoints/interceptor.content/inject-player-api"
import { SUBTITLES_SOURCE } from "@/utils/constants/subtitles"
import {
  adPlayingAtom,
  currentVideoIdAtom,
  sourceTrackAtom,
  subtitlesSourceAtom,
  subtitlesStore,
  subtitlesVisibleAtom,
} from "../../../atoms"
import { syncWithYoutubeCaptionsButton } from "../captions-button-sync"

const toggle = vi.fn<(enabled: boolean) => void>()
const track = [{ start: 0, end: 5000, text: "Hello" }]
const STICKY = "yt-player-sticky-caption"

type Listeners = Record<string, (event: any) => void>

let listeners: Listeners
let stop: () => void

function captionsButton(player = "#movie_player") {
  return document.querySelector<HTMLButtonElement>(`${player} .ytp-subtitles-button`)!
}

function setPressed(pressed: boolean, player?: string) {
  captionsButton(player).setAttribute("aria-pressed", String(pressed))
}

function connectPlayer(button = captionsButton()) {
  const press = vi.fn<() => void>(() => {
    const pressed = String(button.getAttribute("aria-pressed") !== "true")
    button.setAttribute("aria-pressed", pressed)
    localStorage.setItem(STICKY, pressed)
  })
  button.addEventListener("click", press)
  return press
}

// jsdom cannot dispatch a trusted event, so the listeners are called with one.
function click(target: Element, isTrusted = true) {
  listeners.click!({ isTrusted, target })
}

function pressKey(init: Partial<KeyboardEvent> = {}) {
  listeners.keydown!({ isTrusted: true, key: "c", code: "KeyC", ...init })
}

describe("syncWithYoutubeCaptionsButton", () => {
  beforeAll(injectPlayerApi)

  beforeEach(() => {
    vi.useFakeTimers()
    toggle.mockReset()
    window.history.replaceState({}, "", "/watch?v=aqz-KE-bpKQ")
    subtitlesStore.set(currentVideoIdAtom, "aqz-KE-bpKQ")
    subtitlesStore.set(adPlayingAtom, false)
    subtitlesStore.set(subtitlesSourceAtom, SUBTITLES_SOURCE.NATIVE)
    subtitlesStore.set(subtitlesVisibleAtom, false)
    subtitlesStore.set(sourceTrackAtom, [])
    document.body.innerHTML = `
      <div id="inline-preview-player">
        <button class="ytp-subtitles-button" aria-pressed="false"></button>
      </div>
      <div id="movie_player" class="html5-video-player">
        <button class="ytp-subtitles-button" aria-pressed="false"><svg></svg></button>
        <button class="ytp-settings-button"></button>
      </div>
    `
    listeners = {}
    vi.spyOn(window, "addEventListener").mockImplementation((type: string, listener: any) => {
      listeners[type] = listener
    })
    stop = syncWithYoutubeCaptionsButton({ toggleSubtitlesManually: toggle }, "#movie_player")
  })

  afterEach(() => {
    stop()
    localStorage.removeItem(STICKY)
    localStorage.removeItem("yt-player-caption-persistence")
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it("lights up CC when Read Frog displays a track loaded with YouTube captions off", async () => {
    const button = captionsButton()
    connectPlayer(button)
    connectPlayer(captionsButton("#inline-preview-player"))

    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(sourceTrackAtom, track)
    await vi.advanceTimersByTimeAsync(0)

    expect(button.getAttribute("aria-pressed")).toBe("true")
    expect(captionsButton("#inline-preview-player").getAttribute("aria-pressed")).toBe("false")
    expect(toggle).not.toHaveBeenCalled()
  })

  it("mirrors a cached track only while displayed and preserves YouTube's preference", () => {
    const press = connectPlayer()
    subtitlesStore.set(sourceTrackAtom, track)
    expect(press).not.toHaveBeenCalled()

    subtitlesStore.set(subtitlesVisibleAtom, true)
    expect(captionsButton().getAttribute("aria-pressed")).toBe("true")
    expect(localStorage.getItem(STICKY)).toBeNull()

    localStorage.setItem(STICKY, "chosen in another tab")
    subtitlesStore.set(subtitlesVisibleAtom, false)
    expect(captionsButton().getAttribute("aria-pressed")).toBe("false")
    expect(localStorage.getItem(STICKY)).toBe("chosen in another tab")
    expect(press).toHaveBeenCalledTimes(2)
  })

  it("keeps the current player's persistent CC choice even after the track finishes loading", async () => {
    const key = "yt-player-caption-persistence"
    const button = captionsButton()
    const toggleSubtitles = (remember: boolean) => {
      const on = button.getAttribute("aria-pressed") !== "true"
      setPressed(on)
      if (!on || remember) localStorage.setItem(key, String(on))
      // A user-initiated start writes the preference again when the track arrives.
      if (on && remember) void Promise.resolve().then(() => localStorage.setItem(key, "true"))
    }
    Object.assign(document.getElementById("movie_player")!, { toggleSubtitles })
    button.addEventListener("click", () => toggleSubtitles(true))
    localStorage.setItem(key, "previous choice")

    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(sourceTrackAtom, track)
    await Promise.resolve()
    expect(button.getAttribute("aria-pressed")).toBe("true")
    expect(localStorage.getItem(key)).toBe("previous choice")

    subtitlesStore.set(subtitlesVisibleAtom, false)
    expect(button.getAttribute("aria-pressed")).toBe("false")
    expect(localStorage.getItem(key)).toBe("previous choice")
  })

  it("leaves captions the reader already had on alone", () => {
    const press = connectPlayer()
    setPressed(true)
    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(sourceTrackAtom, track)
    subtitlesStore.set(subtitlesVisibleAtom, false)

    expect(press).not.toHaveBeenCalled()
    expect(captionsButton().getAttribute("aria-pressed")).toBe("true")
  })

  it("does not press CC during setup, an empty load or an AI-only track", () => {
    const press = connectPlayer()
    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(subtitlesVisibleAtom, false)
    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(subtitlesSourceAtom, SUBTITLES_SOURCE.AI)
    subtitlesStore.set(sourceTrackAtom, track)

    expect(press).not.toHaveBeenCalled()
  })

  it("respects a disabled captions button", () => {
    const press = connectPlayer()
    captionsButton().setAttribute("aria-disabled", "true")
    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(sourceTrackAtom, track)
    expect(press).not.toHaveBeenCalled()
  })

  it("waits out an ad and does not toggle again on a track refresh", () => {
    const press = connectPlayer()
    subtitlesStore.set(adPlayingAtom, true)
    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(sourceTrackAtom, track)
    expect(press).not.toHaveBeenCalled()

    subtitlesStore.set(adPlayingAtom, false)
    subtitlesStore.set(sourceTrackAtom, [])
    subtitlesStore.set(sourceTrackAtom, [...track])
    expect(press).toHaveBeenCalledOnce()
  })

  it("lets one C press turn both off after Read Frog turned CC on", async () => {
    toggle.mockImplementation((enabled) => subtitlesStore.set(subtitlesVisibleAtom, enabled))
    const press = connectPlayer()
    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(sourceTrackAtom, track)
    pressKey()
    setPressed(false)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle.mock.calls).toEqual([[false]])
    expect(press).toHaveBeenCalledOnce()
    expect(captionsButton().getAttribute("aria-pressed")).toBe("false")
  })

  it("releases only the current video's button and unsubscribes on teardown", () => {
    const press = connectPlayer()
    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(sourceTrackAtom, track)
    stop()
    expect(captionsButton().getAttribute("aria-pressed")).toBe("false")
    subtitlesStore.set(subtitlesVisibleAtom, false)
    subtitlesStore.set(subtitlesVisibleAtom, true)
    expect(press).toHaveBeenCalledTimes(2)
  })

  it("does not turn off the next video's captions on a reused player", () => {
    const press = connectPlayer()
    subtitlesStore.set(subtitlesVisibleAtom, true)
    subtitlesStore.set(sourceTrackAtom, track)
    window.history.replaceState({}, "", "/watch?v=SfcUVFzKRBY")
    subtitlesStore.set(subtitlesVisibleAtom, false)
    expect(press).toHaveBeenCalledOnce()
    expect(captionsButton().getAttribute("aria-pressed")).toBe("true")
  })

  it("turns subtitles on when the reader presses the button on", async () => {
    click(captionsButton().querySelector("svg")!)
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle.mock.calls).toEqual([[true]])
  })

  it("turns subtitles off when the reader presses the button off", async () => {
    setPressed(true)
    subtitlesStore.set(subtitlesVisibleAtom, true)
    click(captionsButton())
    setPressed(false)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle.mock.calls).toEqual([[false]])
  })

  it("follows a player that changes the button a moment after the press", async () => {
    click(captionsButton())
    await vi.advanceTimersByTimeAsync(300)
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle.mock.calls).toEqual([[true]])
  })

  it("follows the C key", async () => {
    pressKey()
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle.mock.calls).toEqual([[true]])
  })

  it("follows an embed's button, which sits outside the player", async () => {
    document.body.innerHTML = `
      <div id="movie_player"></div>
      <button class="ytmClosedCaptioningButtonButton" aria-pressed="false"></button>
    `
    const button = document.querySelector(".ytmClosedCaptioningButtonButton")!
    click(button)
    button.setAttribute("aria-pressed", "true")
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle.mock.calls).toEqual([[true]])
  })

  it("does not restart subtitles that are already on", async () => {
    subtitlesStore.set(subtitlesVisibleAtom, true)
    click(captionsButton())
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle).not.toHaveBeenCalled()
  })

  it("ignores a change nobody pressed the button for", async () => {
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)
    click(captionsButton(), false)
    setPressed(false)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle).not.toHaveBeenCalled()
  })

  it("follows one change per press, leaving out what our fetcher does after it", async () => {
    setPressed(true)
    click(captionsButton())
    setPressed(false)
    await vi.advanceTimersByTimeAsync(0)
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle.mock.calls).toEqual([[false]])
  })

  it("stops waiting on a press the player ignored", async () => {
    click(captionsButton())
    await vi.advanceTimersByTimeAsync(1500)
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle).not.toHaveBeenCalled()
  })

  it.each([
    ["another button", () => click(document.querySelector(".ytp-settings-button")!)],
    ["another player's button", () => click(captionsButton("#inline-preview-player"))],
    ["copying", () => pressKey({ metaKey: true })],
    ["another key", () => pressKey({ key: "m", code: "KeyM" })],
  ])("ignores %s", async (_name, press) => {
    press()
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle).not.toHaveBeenCalled()
  })

  it("stops with the session, a press still waiting included", async () => {
    click(captionsButton())
    stop()
    setPressed(true)
    await vi.advanceTimersByTimeAsync(0)

    expect(toggle).not.toHaveBeenCalled()
  })
})
