import type { SubtitlesProvidersAdapter } from "../../adapter/subtitles-providers-adapter"
import { subtitlesStore, subtitlesVisibleAtom } from "../../atoms"
import { isCaptionsKey } from "../captions-key"

const CAPTIONS_BUTTON_SELECTOR = ".ytp-subtitles-button"
// Embeds draw their controls beside the player instead of inside it.
const EMBED_CAPTIONS_BUTTON_SELECTOR = ".ytmClosedCaptioningButtonButton"
const PRESSED_ATTRIBUTE = "aria-pressed"
const PRESS_SETTLE_TIMEOUT_MS = 1000

type CaptionsSyncAdapter = Pick<SubtitlesProvidersAdapter, "toggleSubtitlesManually">

/**
 * Turns our subtitles on and off with YouTube's own CC button and its `C` key.
 *
 * Only the reader's own press counts. The button also changes when the player opens a video with
 * remembered captions, and when our fetcher turns captions on to be given a track, so watching
 * `aria-pressed` all the time would start or stop subtitles nobody asked for.
 */
export function syncWithYoutubeCaptionsButton(
  adapter: CaptionsSyncAdapter,
  playerContainerSelector: string,
): () => void {
  let stopWaiting: (() => void) | null = null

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
    document.querySelector(`${playerContainerSelector} ${CAPTIONS_BUTTON_SELECTOR}`) ??
    document.querySelector(EMBED_CAPTIONS_BUTTON_SELECTOR)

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
    window.removeEventListener("click", onClick, true)
    window.removeEventListener("keydown", onKeyDown, true)
  }
}
