import { SHOW_ANALYTICS_PREFERENCE } from "@/utils/account-features/ui-policy"
import { i18n } from "@/utils/i18n"
import { ConfigSection } from "../../../components/config-section"
import { PageLayout } from "../../../components/page-layout"
import { AnalyticsItem } from "./analytics"

export function OtherSettingsPage() {
  if (!SHOW_ANALYTICS_PREFERENCE) return null

  return (
    <PageLayout
      title={i18n.t("options.advanced.otherSettings.title")}
      description={i18n.t("options.advanced.otherSettings.pageDescription")}
      innerClassName="flex flex-col gap-10"
    >
      <ConfigSection title={i18n.t("options.advanced.otherSettings.userExperience.title")}>
        <AnalyticsItem />
      </ConfigSection>
    </PageLayout>
  )
}
