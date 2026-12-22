import { expect, it } from "vitest"
import { DEFAULT_CONFIG } from "@/utils/constants/config"
import { configSchema } from "../config"

// The setting ships without a migration so this copy keeps upstream's version numbers.
it("fills hideNativeCaptions in as on for a config stored before it existed", () => {
  const { hideNativeCaptions: _, ...videoSubtitles } = DEFAULT_CONFIG.videoSubtitles
  const parsed = configSchema.parse({ ...DEFAULT_CONFIG, videoSubtitles })

  expect(parsed.videoSubtitles.hideNativeCaptions).toBe(true)
})
