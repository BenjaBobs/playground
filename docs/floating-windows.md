# Floating windows and behavior hosts

A host supplies a native control, not a wrapper around somebody else's children.
Behaviors attach to that control. A floating window presents content independently
of how it was triggered.

```tsx
<Button
  onActivate={remove}
  behaviors={[
    tooltip("Permanently remove this exercise"),
    confirm("Delete this exercise?"),
    shortcut("Ctrl+Delete"),
  ]}
>
  Delete
</Button>

<Button behaviors={[dropdown(<Settings />)]}>Settings</Button>
```

Import `Button` from `@src/common/input/button/Button` and the declaration
factories from `@src/common/input/button/behaviors`. Call `tooltip(text, { delay,
placement })` for a noninteractive hint (500 ms hover delay, immediate keyboard
focus), `dropdown(content, placement)` for a settings panel, and `confirm(question,
{ confirmLabel, cancelLabel, modal })` to guard an action. Options are optional.
Shortcuts use document keydown with exact modifiers (Ctrl, Alt, Shift, Meta)
and a key name. They ignore editable targets, composition and auto-repeat.
When a modal is open, only shortcuts in the keyboard event's active modal
scope are eligible. Choose unique gestures across active controls in a document.

## Activation contract

- Declarations are pure. Validate the entire set during render, including in
  production. Order does not set priority. No child inspection, cloning,
  registration effects for ownership, or forwarding through decorators.
- The host validates claims, tracks the current activation and assembles
  accessibility attributes. Action providers and guards declare their identity
  and surface attributes. Observers and activators are keyed independently;
  their React components own listeners, timers and presentation policy.
- One primary action: either `onActivate` or an action provider such as
  `dropdown`. Native button activation and shortcuts request the same operation.
  A shortcut never calls the underlying action directly. Synchronous throws
  and rejected promises go to `onActivationError(error)` when supplied, or to
  the browser's `window.reportError` otherwise. Either way the lock is released.
- A confirmation is a guard, not an action. Only one interactive guard may
  own the decision. Cancel, Escape, outside dismissal and unmount do not
  authorize work. Repeated activation while awaiting approval or an asynchronous
  action must not run it twice. Invalidate approval if disabled or the action
  or target changes. Keep the action reference stable for the same operation;
  key the host by target identity when reusing it for different records.
  A dropdown identifies JSX content by element type and key, not by the
  fresh element object produced on every render. Replacing an approved target
  closes the panel with its old content; opening the replacement requires
  fresh approval.
- Hints observe focus and hover. Suppress them while interacting, including
  pending timers, asynchronous actions and focus restoration. Fresh keyboard
  focus shows the hint even after a shortcut activation. Preserve the
  control's accessible name and existing descriptions. Provide an accessible
  name even for icon buttons.
- Reject duplicate owners, duplicate gestures, and guards or shortcuts without
  an action. The button is a non-submit control. Don't add a second click path.

## FloatingWindow

```tsx
<FloatingWindow
  open={open}
  position={{ anchor: triggerRef, placement: "bottom-start", gap: 4 }}
  dismissOn={["escape", "outside-press", "focus-leave"]}
  onDismiss={() => setOpen(false)}
  returnFocus={triggerRef}
>
  <Settings />
</FloatingWindow>
```

Import from `@src/common/windows/floating-window/FloatingWindow`. Set `modal` to
block the background or `role="dialog"` for nonmodal dialog semantics. Give
dialogs an accessible name. Keep the host kind and anchor stable while shown.
`initialFocus` and `returnFocus` accept element refs. Set `animation={false}` for
instant transitions, or supply keyframes, duration in milliseconds, easing and
transform origin (`origin`). A new definition applies on the next fresh opening.
Use `onOpened` and `onClosed` to observe completed transitions.

`open` is controlled. Dismissal requests are separate from completed transitions.
When a modal closes natively (for example via `<form method="dialog">`),
`onDismiss` receives `"native-close"` regardless of `dismissOn`. The browser
has already hidden the dialog, so there is no exit animation. Set `open` to
false to accept the closure; keeping it true presents the dialog again.
Position independently of modality: center (default), viewport coordinates or
an anchor ref with preferred side, alignment and gap. The positioner owns available
space; content must shrink or wrap within it. Use CSS anchor positioning, not
a JavaScript layout loop.

Use a manual popover for ordinary content, a dialog presented as a manual
popover for a nonmodal dialog, and showModal for a modal dialog. Keep the host
mounted, mount content for opening through exit, and disable interaction immediately
on exit. Restore focus without stealing an outside click's destination.
Coordinate dismissal per document, respecting nested surfaces.

Animate the inner surface with the original 200 ms ease, top-left four-stage
scale. Reverse from current progress. Reduced motion skips playback. Disposing
a window cancels playback; interrupted transitions never report completion.
