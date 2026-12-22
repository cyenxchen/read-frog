import { configFieldsAtomMap } from "@/utils/atoms/config"
import { subtitlesStore } from "../atoms"

const KEEP_NATIVE_CAPTIONS_ATTRIBUTE = "data-read-frog-keep-native-captions"

/** Goes in front of the rule that hides the player's captions, so the setting applies at once. */
export const HIDING_NATIVE_CAPTIONS_SCOPE = `:root:not([${KEEP_NATIVE_CAPTIONS_ATTRIBUTE}])`

export function keepsNativeCaptions(): boolean {
  return !subtitlesStore.get(configFieldsAtomMap.videoSubtitles).hideNativeCaptions
}

/** Mirrors `videoSubtitles.hideNativeCaptions` onto the page for as long as subtitles run on it. */
export function watchHideNativeCaptionsSetting(): () => void {
  const videoSubtitlesAtom = configFieldsAtomMap.videoSubtitles
  const apply = () => {
    document.documentElement.toggleAttribute(KEEP_NATIVE_CAPTIONS_ATTRIBUTE, keepsNativeCaptions())
  }

  const unsubscribe = subtitlesStore.sub(videoSubtitlesAtom, apply)
  apply()

  return () => {
    unsubscribe()
    document.documentElement.removeAttribute(KEEP_NATIVE_CAPTIONS_ATTRIBUTE)
  }
}
