import type { ComponentPropsWithRef } from "react";
import { useBehaviorHost, type Behavior } from "./behaviorHost";

type ButtonProps = Omit<
  ComponentPropsWithRef<"button">,
  "type" | "onClick" | "ref" | "aria-expanded" | "aria-haspopup"
> & {
  onActivationError?: (error: unknown) => void;
  behaviors?: readonly Behavior[];
  onActivate?: () => void | Promise<void>;
};

export function Button(props: ButtonProps) {
  const { behaviors, onActivate, onActivationError, ...button } = props;
  const host = useBehaviorHost(
    behaviors,
    onActivate,
    !!button.disabled,
    onActivationError,
  );
  const describe = [button["aria-describedby"], host.description]
    .filter(Boolean)
    .join(" ");
  const controls = [button["aria-controls"], host.controls]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <button
        {...button}
        type="button"
        ref={host.element}
        aria-describedby={describe || undefined}
        aria-controls={controls || undefined}
        aria-haspopup={host.popup}
        aria-expanded={host.expanded}
        onClick={host.activate}
      />
      {host.surfaces}
    </>
  );
}
