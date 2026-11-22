import { Flex } from "../common/flex/flex";
import { CheckBox } from "../common/input/checkbox/CheckBox";
import { makeAutoObservable, runInAction } from "mobx";

export const JapaneseSettings = makeAutoObservable({
  japanese: true,
  hiragana: true,
  katakana: true,
  romaji: true,
  keigo: true,
  casual: true,
});

export function JapaneseSettingsCard() {
  return (
    <Flex down bg="white" pad={8} border="1px solid black">
      <h3>Settings</h3>
      <Flex center gap={40}>
        <Flex down>
          <CheckBox
            checked={JapaneseSettings.japanese}
            onChange={(value) =>
              runInAction(() => (JapaneseSettings.japanese = value))
            }
          >
            Japanese
          </CheckBox>
          <CheckBox
            checked={JapaneseSettings.hiragana}
            onChange={(value) => (JapaneseSettings.hiragana = value)}
          >
            Hiragana
          </CheckBox>
          <CheckBox
            checked={JapaneseSettings.katakana}
            onChange={(value) => (JapaneseSettings.katakana = value)}
          >
            Katakana
          </CheckBox>
          <CheckBox
            checked={JapaneseSettings.romaji}
            onChange={(value) => (JapaneseSettings.romaji = value)}
          >
            Romaji
          </CheckBox>
        </Flex>
        <Flex down>
          <CheckBox
            checked={JapaneseSettings.casual}
            onChange={(value) => (JapaneseSettings.casual = value)}
          >
            Casual
          </CheckBox>
          <CheckBox
            checked={JapaneseSettings.keigo}
            onChange={(value) => (JapaneseSettings.keigo = value)}
          >
            Keigo
          </CheckBox>
        </Flex>
      </Flex>
    </Flex>
  );
}
