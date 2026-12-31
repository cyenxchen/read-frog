import { ACCOUNT_FEATURES_ENABLED } from "@/utils/account-features/flag" // fork:account-off
import { recordFeatureActiveDay } from "@/utils/feature-active-days"
import { onMessage } from "@/utils/message"

type CaptureFeatureUsedEvent = typeof import("./analytics").captureFeatureUsedEventInBackground
type CaptureBuiltInAiPromptEvent =
  typeof import("./analytics").captureBuiltInAiPromptEventInBackground

// fork:account-off — a dynamic import, so production builds leave PostHog out.
const ANALYTICS_ENABLED = !import.meta.env.PROD && ACCOUNT_FEATURES_ENABLED

export const captureFeatureUsedEventInBackground: CaptureFeatureUsedEvent = ANALYTICS_ENABLED
  ? async (...args) => {
      const analytics = await import("./analytics")
      await analytics.captureFeatureUsedEventInBackground(...args)
    }
  : async () => {}

const captureBuiltInAiPromptEventInBackground: CaptureBuiltInAiPromptEvent = ANALYTICS_ENABLED
  ? async (...args) => {
      const analytics = await import("./analytics")
      await analytics.captureBuiltInAiPromptEventInBackground(...args)
    }
  : async () => {}

type CaptureSidePanelEvent = typeof import("./analytics").captureSidePanelEventInBackground
export const captureSidePanelEventInBackground: CaptureSidePanelEvent = ANALYTICS_ENABLED
  ? async (...args) => {
      const analytics = await import("./analytics")
      await analytics.captureSidePanelEventInBackground(...args)
    }
  : async () => {}

/**
 * Sole subscriber to the feature-used event, fanning it out to the two consumers that
 * care about it. Sole is not a preference: `@webext-core/messaging` throws if a message
 * key is registered twice in one JS context.
 *
 * Active days are counted here rather than inside the analytics capture because that
 * path returns early on the analytics opt-in, which defaults off on Firefox. Routing
 * engagement through it would freeze the count at zero for exactly the people who are
 * still using the extension — opting out of telemetry is not the same as stopping.
 *
 * Failures are skipped: someone whose provider has been erroring for days is the last
 * person to ask for a store review. So is a note save request, which only records the
 * click; its save_completed says whether the save worked.
 */
export function setupFeatureUsedEventHandlers(): void {
  onMessage("trackFeatureUsedEvent", async (message) => {
    const isSaveRequest =
      message.data.feature === "note_save" && message.data.action_id === "save_requested"
    if (message.data.outcome === "success" && !isSaveRequest) {
      void recordFeatureActiveDay()
    }

    // The sender's top-level tab, not anything from the payload, identifies the page:
    // it reflects the site the user is on even when the feature ran in an iframe.
    await captureFeatureUsedEventInBackground(message.data, message.sender?.tab)
  })

  onMessage("trackBuiltInAiPromptEvent", async (message) => {
    await captureBuiltInAiPromptEventInBackground(message.data)
  })

  onMessage("trackSidePanelEvent", async (message) => {
    await captureSidePanelEventInBackground(message.data)
  })

  onMessage("trackDifficultWordsLevelEvent", async (message) => {
    if (!ANALYTICS_ENABLED) return
    const analytics = await import("./analytics")
    await analytics.captureDifficultWordsLevelEventInBackground(message.data)
  })

  onMessage("trackTranslationModeChangedEvent", async (message) => {
    if (!ANALYTICS_ENABLED) return
    const analytics = await import("./analytics")
    await analytics.captureTranslationModeChangedInBackground(message.data)
  })
}
