// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { subtitlesStore, subtitlesVisibleAtom } from "../../../atoms"
import { syncWithYoutubeCaptionsButton } from "../captions-button-sync"

const toggle = vi.fn<(enabled: boolean) => void>()

type Listeners = Record<string, (event: any) => void>

let listeners: Listeners
let stop: () => void

function captionsButton(player = "#movie_player") {
  return document.querySelector(`${player} .ytp-subtitles-button`)!
}

function setPressed(pressed: boolean, player?: string) {
  captionsButton(player).setAttribute("aria-pressed", String(pressed))
}

// jsdom cannot dispatch a trusted event, so the listeners are called with one.
function click(target: Element, isTrusted = true) {
  listeners.click!({ isTrusted, target })
}

function pressKey(init: Partial<KeyboardEvent> = {}) {
  listeners.keydown!({ isTrusted: true, key: "c", code: "KeyC", ...init })
}

describe("syncWithYoutubeCaptionsButton", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    toggle.mockReset()
    subtitlesStore.set(subtitlesVisibleAtom, false)
    document.body.innerHTML = `
      <div id="inline-preview-player">
        <button class="ytp-subtitles-button" aria-pressed="false"></button>
      </div>
      <div id="movie_player">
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
    vi.restoreAllMocks()
    vi.useRealTimers()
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
