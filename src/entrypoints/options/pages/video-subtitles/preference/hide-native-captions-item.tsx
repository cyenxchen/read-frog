import { useAtom } from "jotai"
import { Switch } from "@/components/ui/base-ui/switch"
import { configFieldsAtomMap } from "@/utils/atoms/config"
import { i18n } from "@/utils/i18n"
import { ConfigItem } from "../../../components/config-item"

export function HideNativeCaptionsItem() {
  const [videoSubtitlesConfig, setVideoSubtitlesConfig] = useAtom(
    configFieldsAtomMap.videoSubtitles,
  )

  return (
    <ConfigItem
      id="subtitles-hide-native-captions"
      title={i18n.t("options.videoSubtitles.preference.hideNativeCaptions.title")}
      description={i18n.t("options.videoSubtitles.preference.hideNativeCaptions.description")}
    >
      <Switch
        checked={videoSubtitlesConfig.hideNativeCaptions}
        onCheckedChange={(hideNativeCaptions) => {
          void setVideoSubtitlesConfig({ hideNativeCaptions })
        }}
      />
    </ConfigItem>
  )
}
