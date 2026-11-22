import type { PropsWithChildren } from "react";
import { useService } from "../../app/services/ServiceProvider";
import { AddressBar } from "./AddressBar";
import { useNotifyRerender } from "../../utils/useNotifyRerender";
import { APP_BASE_PATH } from "../base-path";
import { NavMenu } from "./nav-menu";
import { ScrollRestoration } from "./ScrollRestoration";

export function NavigationLayout(
  props: PropsWithChildren<{ menuRoot: object }>,
) {
  const addressBar = useService(AddressBar);
  useNotifyRerender(addressBar, (state) => [state.path]);

  const relativePath = addressBar.path.startsWith(APP_BASE_PATH + "/")
    ? addressBar.path.slice(APP_BASE_PATH.length)
    : "";

  let cumulativePath = "";
  const classNames = relativePath
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      cumulativePath += "/" + segment;

      return cumulativePath;
    });

  return (
    <div className={classNames.join(" ")}>
      <NavMenu root={props.menuRoot} />
      <ScrollRestoration />
      <main>{props.children}</main>
    </div>
  );
}
