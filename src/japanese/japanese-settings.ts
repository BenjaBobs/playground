import { NotifyingClass } from "../utils/NotifyingClass";

export class JapaneseSettings extends NotifyingClass {
  private readonly preferences = {
    japanese: true,
    hiragana: true,
    katakana: true,
    romaji: true,
    keigo: true,
    casual: true,
  };

  public get japanese(): boolean {
    return this.preferences.japanese;
  }

  public set japanese(value: boolean) {
    this.setPreference("japanese", value);
  }

  public get hiragana(): boolean {
    return this.preferences.hiragana;
  }

  public set hiragana(value: boolean) {
    this.setPreference("hiragana", value);
  }

  public get katakana(): boolean {
    return this.preferences.katakana;
  }

  public set katakana(value: boolean) {
    this.setPreference("katakana", value);
  }

  public get romaji(): boolean {
    return this.preferences.romaji;
  }

  public set romaji(value: boolean) {
    this.setPreference("romaji", value);
  }

  public get keigo(): boolean {
    return this.preferences.keigo;
  }

  public set keigo(value: boolean) {
    this.setPreference("keigo", value);
  }

  public get casual(): boolean {
    return this.preferences.casual;
  }

  public set casual(value: boolean) {
    this.setPreference("casual", value);
  }

  private setPreference(
    name: keyof JapaneseSettings["preferences"],
    value: boolean,
  ): void {
    if (this.preferences[name] === value) return;

    this.preferences[name] = value;

    this.notifyChange();
  }
}
