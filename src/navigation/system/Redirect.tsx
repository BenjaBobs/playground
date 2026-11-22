import { useLayoutEffect } from "react";
import { useService } from "../../app/services/ServiceProvider";
import { AddressBar } from "./AddressBar";
import type { LinkUrl } from "./LinkUrl";

export function Redirect(props: { to: LinkUrl }) {
  const addressBar = useService(AddressBar);

  useLayoutEffect(() => {
    addressBar.setPath(props.to, "replace");
  }, [addressBar, props.to]);

  return null;
}
