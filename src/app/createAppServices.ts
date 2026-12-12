import {
  BrowserEnvironment,
  type WindowLike,
} from "./environment/BrowserEnvironment";
import { ServiceRegistry } from "./services/ServiceRegistry";
import { AddressBar } from "../navigation/system/AddressBar";
import { JapaneseSettings } from "../japanese/japanese-settings";
import { RuntimeEnvironment } from "./environment/RuntimeEnvironment";
import { KanaTyperGame } from "../japanese/exercises/kana-typer/KanaTyperGame";
import { MediaQueries } from "../common/responsive/MediaQueries";

export function createAppServices(
  browser: WindowLike,
  runtime: RuntimeEnvironment,
): ServiceRegistry {
  const game = new KanaTyperGame(runtime);
  game.initialize();

  const addressBar = new AddressBar(browser, runtime.createId);
  const mediaQueries = new MediaQueries(browser);

  return new ServiceRegistry()
    .register(BrowserEnvironment, new BrowserEnvironment(browser))
    .register(MediaQueries, mediaQueries, () => mediaQueries.dispose())
    .register(RuntimeEnvironment, runtime)
    .register(AddressBar, addressBar, () => addressBar.dispose())
    .register(JapaneseSettings, new JapaneseSettings())
    .register(KanaTyperGame, game, () => game.stop());
}
