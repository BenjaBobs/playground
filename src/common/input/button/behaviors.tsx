import {
  isValidElement,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  FloatingWindow,
  type Placement,
} from "../../windows/floating-window/FloatingWindow";
import { Tooltip } from "./Tooltip";
import type { Behavior, Surface } from "./behaviorHost";
import "./behaviors.css";

export { shortcut } from "./shortcut";

const dismissOn = ["escape", "outside-press", "focus-leave"] as const;

export function dropdown(
  content: ReactNode,
  placement: Placement = "bottom-start",
): Behavior {
  return {
    claim: "action",
    identity: isValidElement(content) ? [content.type, content.key] : [content],
    attributes: (surface) => ({ controls: surface.id, expanded: surface.open }),
    render: (surface) => (
      <Dropdown surface={surface} placement={placement}>
        {content}
      </Dropdown>
    ),
  };
}

export function tooltip(
  content: string,
  options: { delay?: number; placement?: Placement } = {},
): Behavior {
  return {
    claim: "observer",
    key: "hint",
    describes: true,
    render: (interaction) => (
      <Tooltip
        interaction={interaction}
        content={content}
        delay={options.delay ?? 500}
        placement={options.placement ?? "top"}
      />
    ),
  };
}

export function confirm(
  question: string,
  options: ConfirmationOptions = {},
): Behavior {
  return {
    claim: "guard",
    identity: [question, !!options.modal],
    attributes: (surface) => ({
      controls: surface.id,
      expanded: surface.open,
      popup: "dialog",
    }),
    render: (surface, approve) => (
      <Confirmation
        surface={surface}
        question={question}
        options={options}
        approve={approve}
      />
    ),
  };
}

function Dropdown(props: {
  surface: Surface;
  placement: Placement;
  children: ReactNode;
}) {
  const surface = props.surface;
  // Never mount replacement content under the previous target's approval,
  // including while that target is animating out.
  const [presented, setPresented] = useState<ReactNode>(null);
  useLayoutEffect(() => {
    if (surface.open) setPresented(() => props.children);
  }, [surface.open, props.children]);

  return (
    <FloatingWindow
      id={surface.id}
      open={surface.open}
      position={{ anchor: surface.anchor, placement: props.placement }}
      dismissOn={dismissOn}
      onDismiss={surface.close}
      onClosed={() => setPresented(null)}
      returnFocus={surface.anchor}
    >
      {surface.open ? props.children : presented}
    </FloatingWindow>
  );
}

interface ConfirmationOptions {
  confirmLabel?: string;
  cancelLabel?: string;
  modal?: boolean;
}

function Confirmation(props: {
  surface: Surface;
  question: string;
  options: ConfirmationOptions;
  approve: () => void;
}) {
  const surface = props.surface;
  const cancel = useRef<HTMLButtonElement>(null);
  const modal = props.options.modal;
  return (
    <FloatingWindow
      role="dialog"
      modal={modal}
      id={surface.id}
      aria-labelledby={surface.id + "-question"}
      open={surface.open}
      initialFocus={cancel}
      returnFocus={surface.anchor}
      position={
        modal ? "center" : { anchor: surface.anchor, placement: "top", gap: 6 }
      }
      dismissOn={modal ? ["escape"] : dismissOn}
      onDismiss={surface.close}
    >
      <div className="button-confirmation">
        <p id={surface.id + "-question"}>{props.question}</p>
        <button type="button" ref={cancel} onClick={surface.close}>
          {props.options.cancelLabel ?? "Cancel"}
        </button>
        <button type="button" onClick={props.approve}>
          {props.options.confirmLabel ?? "Confirm"}
        </button>
      </div>
    </FloatingWindow>
  );
}
