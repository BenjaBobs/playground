import { Flex } from "../common/flex/flex";
import { CheckBox } from "../common/input/checkbox/CheckBox";
import { useService } from "../app/services/ServiceProvider";
import { useNotifyRerender } from "../utils/useNotifyRerender";
import { JapaneseSettings } from "./japanese-settings";

export function JapaneseSettingsCard() {
  const settings = useService(JapaneseSettings);
  useNotifyRerender(settings);

  return (
    <Flex direction="column" bg="white" pad={8} border="1px solid black">
      <h3>Settings</h3>
      <Flex align="center" justify="center" gap={40}>
        <Flex direction="column">
          <CheckBox
            checked={settings.japanese}
            onChange={(value) => (settings.japanese = value)}
          >
            Japanese
          </CheckBox>
          <CheckBox
            checked={settings.hiragana}
            onChange={(value) => (settings.hiragana = value)}
          >
            Hiragana
          </CheckBox>
          <CheckBox
            checked={settings.katakana}
            onChange={(value) => (settings.katakana = value)}
          >
            Katakana
          </CheckBox>
          <CheckBox
            checked={settings.romaji}
            onChange={(value) => (settings.romaji = value)}
          >
            Romaji
          </CheckBox>
        </Flex>
        <Flex direction="column">
          <CheckBox
            checked={settings.casual}
            onChange={(value) => (settings.casual = value)}
          >
            Casual
          </CheckBox>
          <CheckBox
            checked={settings.keigo}
            onChange={(value) => (settings.keigo = value)}
          >
            Keigo
          </CheckBox>
        </Flex>
      </Flex>
    </Flex>
  );
}
