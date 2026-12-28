import type { SubtitlesProvidersAdapter } from "../../adapter/subtitles-providers-adapter"
import { atom } from "jotai"
import {
  SUBTITLES_SOURCE,
  YOUTUBE_CAPTIONS_BUTTON_SELECTOR,
  YOUTUBE_EMBED_CAPTIONS_BUTTON_SELECTOR,
  YOUTUBE_TOGGLE_CAPTIONS_EVENT,
} from "@/utils/constants/subtitles"
import { getYoutubeVideoId } from "@/utils/subtitles/video-id"
import {
  adPlayingAtom,
  currentVideoIdAtom,
  sourceTrackAtom,
  subtitlesSourceAtom,
  subtitlesStore,
  subtitlesVisibleAtom,
} from "../../atoms"
import { isCaptionsKey } from "../captions-key"

const PRESSED_ATTRIBUTE = "aria-pressed"
const PRESS_SETTLE_TIMEOUT_MS = 1000

type CaptionsSyncAdapter = Pick<SubtitlesProvidersAdapter, "toggleSubtitlesManually">

// Visibility alone includes player setup and failed loads. A transcript alone has no overlay.
const captionsStateAtom = atom((get) => {
  if (!get(subtitlesVisibleAtom) || get(subtitlesSourceAtom) !== SUBTITLES_SOURCE.NATIVE) {
    return "off"
  }
  return get(adPlayingAtom) || get(sourceTrackAtom).length === 0 ? "waiting" : "ready"
})

export function syncWithYoutubeCaptionsButton(
  adapter: CaptionsSyncAdapter,
  playerContainerSelector: string,
): () => void {
  let stopWaiting: (() => void) | null = null
  let turnedOn: HTMLElement | null = null

  // YouTube also changes CC for remembered preferences and our fetcher. Only follow a user press.
  const followNextChange = (button: Element) => {
    stopWaiting?.()
    const before = button.getAttribute(PRESSED_ATTRIBUTE)

    const observer = new MutationObserver(() => {
      const pressed = button.getAttribute(PRESSED_ATTRIBUTE)
      if (pressed === before) return
      stopWaiting?.()

      if (pressed !== "true") {
        adapter.toggleSubtitlesManually(false)
      } else if (!subtitlesStore.get(subtitlesVisibleAtom)) {
        adapter.toggleSubtitlesManually(true)
      }
    })
    observer.observe(button, { attributes: true, attributeFilter: [PRESSED_ATTRIBUTE] })
    // A press the player ignores, as on a video with no captions, changes nothing.
    const timer = setTimeout(() => stopWaiting?.(), PRESS_SETTLE_TIMEOUT_MS)

    stopWaiting = () => {
      observer.disconnect()
      clearTimeout(timer)
      stopWaiting = null
    }
  }

  const findButton = () =>
    document.querySelector<HTMLElement>(
      `${playerContainerSelector} ${YOUTUBE_CAPTIONS_BUTTON_SELECTOR}`,
    ) ?? document.querySelector<HTMLElement>(YOUTUBE_EMBED_CAPTIONS_BUTTON_SELECTOR)

  const currentButton = () => {
    if (
      subtitlesStore.get(adPlayingAtom) ||
      subtitlesStore.get(currentVideoIdAtom) !== getYoutubeVideoId()
    ) {
      return null
    }
    const button = findButton()
    return button?.matches(':disabled, [aria-disabled="true"]') ? null : button
  }

  const toggleForThisVideo = (button: HTMLElement) => {
    stopWaiting?.()
    // Dispatch synchronously on the button so the page script acts on the same player we checked.
    button.dispatchEvent(new Event(YOUTUBE_TOGGLE_CAPTIONS_EVENT, { bubbles: true }))
  }

  const restoreButton = () => {
    const button = turnedOn
    turnedOn = null
    if (button && button === currentButton() && button.getAttribute(PRESSED_ATTRIBUTE) === "true") {
      toggleForThisVideo(button)
    }
  }

  const syncButton = () => {
    const state = subtitlesStore.get(captionsStateAtom)
    if (state === "off") restoreButton()
    if (state !== "ready") return

    const button = currentButton()
    if (button?.getAttribute(PRESSED_ATTRIBUTE) !== "false") return

    turnedOn = button
    toggleForThisVideo(button)
  }
  const unsubscribe = subtitlesStore.sub(captionsStateAtom, syncButton)
  syncButton()

  const onClick = (event: MouseEvent) => {
    if (!event.isTrusted) return
    const button = findButton()
    if (button && event.target instanceof Node && button.contains(event.target)) {
      followNextChange(button)
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.isTrusted || !isCaptionsKey(event)) return
    const button = findButton()
    if (button) followNextChange(button)
  }

  // Capture on window runs before the player's handlers, while the button still has its old state.
  window.addEventListener("click", onClick, true)
  window.addEventListener("keydown", onKeyDown, true)

  return () => {
    stopWaiting?.()
    unsubscribe()
    restoreButton()
    window.removeEventListener("click", onClick, true)
    window.removeEventListener("keydown", onKeyDown, true)
  }
}
