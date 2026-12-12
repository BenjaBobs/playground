import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import {
  FloatingWindow,
  type Placement,
} from "../../windows/floating-window/FloatingWindow";
import { isRestoringFocus } from "../../windows/floating-window/focusRestoration";
import type { Interaction } from "./behaviorHost";

export function Tooltip(props: {
  interaction: Interaction;
  content: string;
  delay: number;
  placement: Placement;
}) {
  const interaction = props.interaction;
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const focused = useRef(false);
  const hovered = useRef(false);

  function hide() {
    clearTimeout(timer.current);
    setVisible(false);
    hovered.current = false;
    focused.current = false;
  }

  function enter() {
    if (interaction.suppressed) return;

    hovered.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(true), props.delay);
  }

  function leave() {
    hovered.current = false;
    clearTimeout(timer.current);
    if (!focused.current)
      timer.current = setTimeout(() => setVisible(false), 100);
  }

  const observeEnter = useEffectEvent((event: PointerEvent) => {
    if (event.pointerType !== "touch") enter();
  });
  const observeLeave = useEffectEvent(leave);
  const observeFocus = useEffectEvent((event: FocusEvent) => {
    if (interaction.suppressed || isRestoringFocus(event.target)) return;

    clearTimeout(timer.current);
    focused.current = true;
    setVisible(true);
  });
  const observeBlur = useEffectEvent(() => {
    focused.current = false;
    if (!hovered.current) setVisible(false);
  });

  useLayoutEffect(() => {
    const anchor = interaction.anchor.current!;
    anchor.addEventListener("pointerenter", observeEnter);
    anchor.addEventListener("pointerleave", observeLeave);
    anchor.addEventListener("focus", observeFocus);
    anchor.addEventListener("blur", observeBlur);

    return () => {
      clearTimeout(timer.current);
      anchor.removeEventListener("pointerenter", observeEnter);
      anchor.removeEventListener("pointerleave", observeLeave);
      anchor.removeEventListener("focus", observeFocus);
      anchor.removeEventListener("blur", observeBlur);
    };
  }, [interaction.anchor]);

  useLayoutEffect(() => {
    if (interaction.suppressed) hide();
  }, [interaction.suppressed]);

  useLayoutEffect(() => {
    if (interaction.activation) hide();
  }, [interaction.activation]);

  return (
    <>
      <span hidden id={interaction.id}>
        {props.content}
      </span>
      <FloatingWindow
        role="tooltip"
        open={visible && !interaction.suppressed}
        position={{
          anchor: interaction.anchor,
          placement: props.placement,
          gap: 6,
        }}
        dismissOn={["escape"]}
        onDismiss={hide}
        returnFocus={false}
      >
        <div
          className="button-hint"
          onPointerEnter={enter}
          onPointerLeave={leave}
        >
          {props.content}
        </div>
      </FloatingWindow>
    </>
  );
}
