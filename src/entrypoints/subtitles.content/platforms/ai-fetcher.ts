import type { PlatformConfig } from "."
import type { SubtitlesFetcherFactories } from "../adapter/subtitles-switch"
import { ACCOUNT_FEATURES_ENABLED } from "@/utils/account-features/flag"
import { AiSubtitlesFetcher } from "@/utils/subtitles/fetchers"
import { aiSubtitlesWaitAtom, subtitlesStore } from "../atoms"

/** The AI fetcher factory of a platform that can key its video for the server; none otherwise. */
export function aiFetcherFactories({
  createAiSubtitlesContext,
}: Pick<PlatformConfig, "createAiSubtitlesContext">): Pick<SubtitlesFetcherFactories, "ai"> {
  return ACCOUNT_FEATURES_ENABLED && createAiSubtitlesContext
    ? {
        ai: () =>
          new AiSubtitlesFetcher(createAiSubtitlesContext, {
            onWaitChange: (wait) => subtitlesStore.set(aiSubtitlesWaitAtom, wait),
          }),
      }
    : {}
}
