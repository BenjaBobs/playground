import {
  BrowserEnvironment,
  type WindowLike,
} from "./environment/BrowserEnvironment";
import { ServiceRegistry } from "./services/ServiceRegistry";
import { AddressBar } from "../navigation/system/AddressBar";

export function createAppServices(browser: WindowLike): ServiceRegistry {
  const addressBar = new AddressBar(browser);

  return new ServiceRegistry()
    .register(BrowserEnvironment, new BrowserEnvironment(browser))
    .register(AddressBar, addressBar, () => addressBar.dispose());
}
