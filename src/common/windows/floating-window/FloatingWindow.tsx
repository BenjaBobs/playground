import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useEffectEvent,
  type AriaAttributes,
  type AriaRole,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { cancelAnimation } from "../../anim/cancelAnimation";
import { registerWindow, type DismissReason } from "./dismissal";
import { restoreFocus } from "./focusRestoration";
import "./FloatingWindow.css";

export type Placement =
  `${"top" | "bottom" | "left" | "right"}${"" | "-start" | "-end"}`;
export type WindowPosition =
  | "center"
  | { x: number; y: number }
  | {
      anchor: RefObject<HTMLElement | null>;
      placement?: Placement;
      gap?: number;
    };
export interface WindowAnimation {
  keyframes: Keyframe[];
  duration: number;
  easing?: string;
  origin?: string;
}
export const windowAnimation: WindowAnimation = {
  keyframes: [
    { transform: "scale(0, 0)", offset: 0 },
    { transform: "scale(0.1, 0.5)", offset: 0.3 },
    { transform: "scale(0.1, 1)", offset: 0.7 },
    { transform: "scale(1, 1)", offset: 1 },
  ],
  duration: 200,
  easing: "ease",
  origin: "top left",
};

export type FloatingWindowProps = Omit<AriaAttributes, "aria-modal"> & {
  open: boolean;
  children: ReactNode;
  id?: string;
  className?: string;
  style?: CSSProperties;
  position?: WindowPosition;
  animation?: WindowAnimation | false;
  initialFocus?: RefObject<HTMLElement | null>;
  returnFocus?: RefObject<HTMLElement | null> | false;
  onOpened?: () => void;
  onClosed?: () => void;
} & (
    | { modal?: false; role?: Exclude<AriaRole, "dialog" | "alertdialog"> }
    | ({ modal?: boolean; role?: "dialog" | "alertdialog" } & (
        { "aria-label": string } | { "aria-labelledby": string }
      ))
  ) &
  (
    | { dismissOn?: never; onDismiss?: never }
    | {
        dismissOn: readonly DismissReason[];
        onDismiss: (reason: DismissReason | "native-close") => void;
      }
  );

export function FloatingWindow(props: FloatingWindowProps) {
  const host = useRef<HTMLElement | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"opening" | "open" | "closing" | "closed">(
    "closed",
  );
  const [nativeClosures, setNativeClosures] = useState(0);
  const isPresent = props.open || phase !== "closed";
  const position = props.position ?? "center";
  const anchor =
    typeof position === "object" && "anchor" in position
      ? position.anchor
      : undefined;
  const name = "--window-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const Tag =
    props.modal || props.role === "dialog" || props.role === "alertdialog"
      ? "dialog"
      : "div";
  const motion = useRef<Animation | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const shown = useRef(false);
  const notifyCompletion = useEffectEvent(() => {
    if (phase === "open" && props.open) props.onOpened?.();
    if (phase === "closed" && !props.open) props.onClosed?.();
  });
  const requestDismiss = useEffectEvent((reason: DismissReason) => {
    if (!props.open || !props.dismissOn?.includes(reason)) return false;
    props.onDismiss(reason);
    return true;
  });

  useLayoutEffect(() => {
    const element = anchor?.current;
    if (!isPresent || !element) return;

    const style = element.style;
    style.anchorName = [style.anchorName, name].filter(Boolean).join(", ");
    return () => {
      style.anchorName = style.anchorName
        .split(",")
        .map((token) => token.trim())
        .filter((token) => token !== name)
        .join(", ");
    };
  }, [anchor, isPresent, name]);

  useLayoutEffect(() => {
    if (!props.open || (anchor && !anchor.current?.isConnected)) return;

    return registerWindow(host.current!, anchor?.current, requestDismiss);
  }, [props.open, anchor]);

  const transition = useEffectEvent((opening: boolean) => {
    const element = host.current!;
    const content = surface.current!;
    const playback = motion.current;
    if (opening) {
      content.inert = false;
      if (!shown.current) {
        previousFocus.current = element.ownerDocument
          .activeElement as HTMLElement | null;
        if (props.modal) (element as HTMLDialogElement).showModal();
        else element.showPopover();
        shown.current = true;
      }
      props.initialFocus?.current?.focus();
    } else if (element.contains(element.ownerDocument.activeElement)) {
      if (props.modal) element.focus();
      else if (props.returnFocus !== false)
        restoreFocus(
          props.returnFocus?.current ??
            anchor?.current ??
            previousFocus.current,
        );
    }

    if (!opening) content.inert = true;
    setPhase(opening ? "opening" : "closing");

    const finish = () => {
      if (opening) {
        setPhase("open");
      } else {
        stopAnimation(motion);
        shown.current = false;
        if (props.modal)
          restoreFocus(
            props.returnFocus === false
              ? null
              : (props.returnFocus?.current ?? previousFocus.current),
            element as HTMLDialogElement,
          );
        else element.hidePopover();
        setPhase("closed");
      }
    };

    if (!playback && !opening) {
      finish();
      return;
    }
    if (!playback) {
      const definition = props.animation ?? windowAnimation;
      if (
        !definition ||
        !definition.duration ||
        element.ownerDocument.defaultView!.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches
      ) {
        finish();
        return;
      }

      content.style.transformOrigin = definition.origin ?? "center";
      motion.current = content.animate(definition.keyframes, {
        duration: definition.duration,
        easing: definition.easing,
        fill: "both",
      });
    }
    const animation = motion.current!;
    animation.onfinish = finish;
    animation.playbackRate = opening ? 1 : -1;
    animation.play();
  });

  useLayoutEffect(() => {
    const element = host.current!;
    return () => {
      stopAnimation(motion);
      if (!shown.current) return;
      shown.current = false;
      if (props.modal) (element as HTMLDialogElement).close();
      else if (element.isConnected) element.hidePopover();
    };
  }, [Tag, props.modal]);

  useLayoutEffect(() => {
    if (props.open && anchor && !anchor.current?.isConnected) return;
    if (props.open || shown.current) transition(props.open);
  }, [props.open, Tag, props.modal, anchor, nativeClosures]);

  const previousPhase = useRef(phase);
  useLayoutEffect(() => {
    if (previousPhase.current === phase) return;
    previousPhase.current = phase;
    notifyCompletion();
  }, [phase]);

  const aria = Object.fromEntries(
    Object.entries(props).filter(([key]) => key.startsWith("aria-")),
  );
  return (
    <Tag
      {...aria}
      ref={(element: HTMLElement | null) => {
        host.current = element;
      }}
      id={props.id}
      role={props.role}
      popover={props.modal ? undefined : "manual"}
      onClose={(event) => {
        // Ignore descendant events, our own close(), and queued events from
        // a previous opening. Native form submission already hid the dialog.
        if (
          !props.modal ||
          event.target !== host.current ||
          !shown.current ||
          (event.target as HTMLDialogElement).open
        )
          return;

        shown.current = false;
        stopAnimation(motion);
        setPhase("closed");
        if (!props.open) return;

        // Reconcile even if the owner keeps open=true.
        setNativeClosures((count) => count + 1);
        props.onDismiss?.("native-close");
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (props.open && props.dismissOn?.includes("escape"))
          props.onDismiss("escape");
      }}
      className={["floating-window", props.className].filter(Boolean).join(" ")}
      data-state={phase}
      data-coordinates={
        typeof position === "object" && "x" in position ? "" : undefined
      }
      data-placement={
        typeof position === "object" && "anchor" in position
          ? (position.placement ?? "bottom-start")
          : undefined
      }
      style={{ ...props.style, ...positionStyle(position, name) }}
    >
      {isPresent && (
        <div ref={surface} className="floating-window-surface">
          {props.children}
        </div>
      )}
    </Tag>
  );
}

function stopAnimation(motion: RefObject<Animation | null>) {
  if (!motion.current) return;

  motion.current.onfinish = null;
  cancelAnimation(motion.current);
  motion.current = null;
}

function positionStyle(position: WindowPosition, name: string): CSSProperties {
  if (position === "center") return {};
  if ("x" in position)
    return {
      "--x": Math.max(8, position.x) + "px",
      "--y": Math.max(8, position.y) + "px",
    } as CSSProperties;

  return {
    positionAnchor: name,
    "--gap": (position.gap ?? 0) + "px",
  } as CSSProperties;
}
