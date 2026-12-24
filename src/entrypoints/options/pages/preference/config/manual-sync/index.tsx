import { lazy, Suspense } from "react"
import { ConfigDetailSection } from "@/entrypoints/options/components/config-detail-section"
import { PageLayout } from "@/entrypoints/options/components/page-layout"
import { ACCOUNT_FEATURES_ENABLED } from "@/utils/account-features/flag" // fork:account-off
import { i18n } from "@/utils/i18n"
import { ManualConfigSyncConfigItems } from "../manual-config-sync"

// Vite needs a build-time check at the import site to omit the sync chunk.
const GoogleDriveSyncConfigItem =
  !import.meta.env.PROD && ACCOUNT_FEATURES_ENABLED
    ? lazy(() =>
        import("../google-drive-sync").then((module) => ({
          default: module.GoogleDriveSyncConfigItem,
        })),
      )
    : null

export function ManualSyncPage() {
  return (
    <PageLayout
      title={i18n.t("options.preference.title")}
      description={i18n.t("options.preference.pageDescription")}
    >
      <ConfigDetailSection
        backTo="/preference"
        title={
          <span id="manual-sync">{i18n.t("options.preference.config.manualSyncPage.title")}</span>
        }
      >
        {GoogleDriveSyncConfigItem && (
          <Suspense fallback={null}>
            <GoogleDriveSyncConfigItem />
          </Suspense>
        )}
        <ManualConfigSyncConfigItems />
      </ConfigDetailSection>
    </PageLayout>
  )
}
