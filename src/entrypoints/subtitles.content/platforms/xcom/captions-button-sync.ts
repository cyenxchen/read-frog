import type { SubtitlesProvidersAdapter } from "../../adapter/subtitles-providers-adapter"
import { XCOM_PLAYER_CONTAINER_SELECTOR } from "@/utils/constants/subtitles"
import { keepsNativeCaptions } from "../../adapter/native-captions-setting"
import { subtitlesStore, subtitlesVisibleAtom } from "../../atoms"
import { isCaptionsKey } from "../captions-key"

// X's button has only a translated label, so its icon tells it apart: the current player names the
// icon, and the older one draws it with this curve, both on and off.
const CAPTIONS_ICON_SELECTOR = '[data-icon^="icon-closed-caption"], path[d*="1.872 0-3.258 1.4"]'
const EDITABLE_SELECTOR = "input, textarea, [contenteditable='true']"
const PRESS_SETTLE_TIMEOUT_MS = 1000
const REPEATED_PRESS_SETTLE_MS = 300

type CaptionsSyncAdapter = Pick<SubtitlesProvidersAdapter, "toggleSubtitlesManually">

function showingTracks(video: HTMLVideoElement): TextTrack[] {
  return Array.from(video.textTracks).filter(
    (track) =>
      track.mode === "showing" && (track.kind === "subtitles" || track.kind === "captions"),
  )
}

/**
 * Turns our subtitles on and off with X's own captions button and its `C` key.
 *
 * X reads whether its captions are on from the video's text tracks, and we hide those tracks while
 * ours are on. So X takes a press then as "show captions" and its button never says they are on:
 * that press is the reader turning everything off, and X's captions are turned back off after it.
 */
export function syncWithXcomCaptionsButton(adapter: CaptionsSyncAdapter): () => void {
  let stopWaiting: (() => void) | null = null

  const turnOffNativeCaptions = (video: HTMLVideoElement, pressAgain: () => void) => {
    // X's own switch also makes it remember the choice for the next video. It has not taken in the
    // first press until its handlers for this track change have run.
    const press = setTimeout(pressAgain, 0)
    const settle = setTimeout(() => {
      stopWaiting = null
      for (const track of showingTracks(video)) track.mode = "disabled"
    }, REPEATED_PRESS_SETTLE_MS)
    stopWaiting = () => {
      clearTimeout(press)
      clearTimeout(settle)
      stopWaiting = null
    }
  }

  const followNextChange = (pressAgain: () => void) => {
    stopWaiting?.()
    const video = document.querySelector<HTMLVideoElement>(
      `${XCOM_PLAYER_CONTAINER_SELECTOR} video`,
    )
    if (!video) return
    const tracks = video.textTracks
    const before = showingTracks(video).length > 0
    const hidesNativeCaptions = subtitlesStore.get(subtitlesVisibleAtom) && !keepsNativeCaptions()

    const onTrackChange = () => {
      // Our fetcher's listener can run first and hide the track X just showed, so its mode says
      // nothing here; that it changed at all is the press.
      if (hidesNativeCaptions) {
        stopWaiting?.()
        adapter.toggleSubtitlesManually(false)
        turnOffNativeCaptions(video, pressAgain)
        return
      }

      const showing = showingTracks(video).length > 0
      if (showing === before) return
      stopWaiting?.()

      if (!showing) {
        adapter.toggleSubtitlesManually(false)
      } else if (!subtitlesStore.get(subtitlesVisibleAtom)) {
        adapter.toggleSubtitlesManually(true)
      }
    }
    tracks.addEventListener("change", onTrackChange)
    const timer = setTimeout(() => stopWaiting?.(), PRESS_SETTLE_TIMEOUT_MS)

    stopWaiting = () => {
      tracks.removeEventListener("change", onTrackChange)
      clearTimeout(timer)
      stopWaiting = null
    }
  }

  const onClick = (event: MouseEvent) => {
    if (!event.isTrusted || !(event.target instanceof Element)) return
    const button = event.target.closest<HTMLElement>("button, [role='button']")
    if (
      button?.closest(XCOM_PLAYER_CONTAINER_SELECTOR) &&
      button.querySelector(CAPTIONS_ICON_SELECTOR)
    ) {
      followNextChange(() => button.click())
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.isTrusted || !isCaptionsKey(event)) return
    const { target, key, code } = event
    if (!(target instanceof Element) || target.closest(EDITABLE_SELECTOR)) return
    followNextChange(() => {
      target.dispatchEvent(
        new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true }),
      )
    })
  }

  // Capture on window runs before the player's handlers, while the tracks still have their old modes.
  window.addEventListener("click", onClick, true)
  window.addEventListener("keydown", onKeyDown, true)

  return () => {
    stopWaiting?.()
    window.removeEventListener("click", onClick, true)
    window.removeEventListener("keydown", onKeyDown, true)
  }
}
