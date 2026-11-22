import {
  BrowserEnvironment,
  type WindowLike,
} from "./environment/BrowserEnvironment";
import { ServiceRegistry } from "./services/ServiceRegistry";

export function createAppServices(browser: WindowLike): ServiceRegistry {
  return new ServiceRegistry().register(
    BrowserEnvironment,
    new BrowserEnvironment(browser),
  );
}
