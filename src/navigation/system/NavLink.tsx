import type { CSSProperties, ReactNode } from "react";
import { useService } from "../../app/services/ServiceProvider";
import { AddressBar } from "./AddressBar";
import { useNotifyRerender } from "../../utils/useNotifyRerender";
import type { LinkUrl } from "./LinkUrl";
import { Link } from "./Link";

export function NavLink(props: {
  to: LinkUrl;
  children?: ReactNode;
  className?: (isActive: boolean) => string | undefined;
  style?: (isActive: boolean) => CSSProperties | undefined;
  shouldMatchExactly?: boolean;
  shouldPreventInstantTouchClick?: boolean;
  tabIndex?: number;
}) {
  const addressBar = useService(AddressBar);
  useNotifyRerender(addressBar, (state) => [state.path]);

  const pathname = normalizePath(addressBar.path);
  const target = normalizePath(new URL(props.to, addressBar.getUrl()).pathname);
  const isCurrentPage = pathname === target;
  const isActive =
    isCurrentPage ||
    (!props.shouldMatchExactly && pathname.startsWith(target + "/"));

  return (
    <Link
      to={props.to}
      className={props.className?.(isActive)}
      style={props.style?.(isActive)}
      aria-current={isCurrentPage ? "page" : undefined}
      tabIndex={props.tabIndex}
      shouldPreventInstantTouchClick={
        props.shouldPreventInstantTouchClick && isActive
      }
    >
      {props.children}
    </Link>
  );
}

function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}
