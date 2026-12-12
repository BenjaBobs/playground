import type { PropsWithChildren } from "react";
import "./CheckBox.css";

export function CheckBox(
  props: PropsWithChildren<{
    checked?: boolean;
    onChange?: (checked: boolean) => void;
  }>,
) {
  return (
    <label className="checkbox-container">
      <input
        type="checkbox"
        checked={props.checked ?? false}
        onChange={(event) => props.onChange?.(event.currentTarget.checked)}
      />
      {props.children}
    </label>
  );
}
