import { useRef, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { useService } from "../../app/services/ServiceProvider";
import { AddressBar } from "./AddressBar";
import type { LinkUrl } from "./LinkUrl";
import { isAppPath } from "../base-path";

export type LinkProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
> & {
  to: string | LinkUrl;
  shouldPreventInstantTouchClick?: boolean;
};

export function Link(props: LinkProps) {
  const addressBar = useService(AddressBar);
  const touchedAt = useRef<number | null>(null);

  const anchorProps = { ...props };
  Reflect.deleteProperty(anchorProps, "to");
  Reflect.deleteProperty(anchorProps, "shouldPreventInstantTouchClick");

  const navigateToLink = (event: MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(event);
    if (event.defaultPrevented) return;

    if (
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;

    if (event.currentTarget.hasAttribute("download")) return;

    const target = event.currentTarget.target.toLowerCase();
    if (target && target !== "_self") return;

    let destination: URL;
    try {
      destination = new URL(props.to, addressBar.getUrl());
    } catch {
      return;
    }
    if (
      destination.origin !== addressBar.origin ||
      !isAppPath(destination.pathname)
    )
      return;

    event.preventDefault();

    if (
      props.shouldPreventInstantTouchClick &&
      touchedAt.current !== null &&
      Date.now() - touchedAt.current < 100
    )
      return;

    addressBar.setUrl(destination.href);
  };

  return (
    <a
      {...anchorProps}
      href={props.to}
      onTouchStart={(event) => {
        touchedAt.current = Date.now();
        props.onTouchStart?.(event);
      }}
      onClick={navigateToLink}
    />
  );
}
