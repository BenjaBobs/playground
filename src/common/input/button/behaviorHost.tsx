import {
  Fragment,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

export interface Surface {
  anchor: RefObject<HTMLElement | null>;
  id: string;
  open: boolean;
  close: () => void;
}

export interface Interaction {
  anchor: RefObject<HTMLElement | null>;
  id: string;
  suppressed: boolean;
  activation: number;
}

export type Behavior =
  | (Interactive & { claim: "action"; render: (surface: Surface) => ReactNode })
  | (Interactive & {
      claim: "guard";
      render: (surface: Surface, approve: () => void) => ReactNode;
    })
  | {
      claim: "observer";
      key: string;
      describes?: boolean;
      render: (interaction: Interaction) => ReactNode;
    }
  | {
      claim: "activator";
      key: string;
      render: (anchor: Surface["anchor"], activate: () => void) => ReactNode;
    };

type Action = () => void | Promise<void>;

export function resolveBehaviors(
  behaviors: readonly Behavior[] = [],
  action?: Action,
) {
  let provider: Extract<Behavior, { claim: "action" }> | undefined;
  let guard: Extract<Behavior, { claim: "guard" }> | undefined;
  const attachments = new Map<
    string,
    Extract<Behavior, { claim: "observer" | "activator" }>
  >();

  for (const behavior of behaviors) {
    if (behavior.claim === "action") {
      if (provider || action)
        throw new Error("Conflicting button behavior: action");
      provider = behavior;
    } else if (behavior.claim === "guard") {
      if (guard) throw new Error("Conflicting button behavior: guard");
      guard = behavior;
    } else {
      const key = behavior.claim + "-" + behavior.key;
      if (attachments.has(key)) throw new Error("Duplicate " + behavior.key);
      attachments.set(key, behavior);
    }
  }

  if (
    !action &&
    !provider &&
    (guard || behaviors.some((item) => item.claim === "activator"))
  )
    throw new Error("Guards and activators require a primary action");

  return { provider, guard, attachments };
}

export function useBehaviorHost(
  behaviors: readonly Behavior[] | undefined,
  action: Action | undefined,
  disabled: boolean,
  onActivationError?: (error: unknown) => void,
) {
  const config = resolveBehaviors(behaviors, action);
  const element = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [session, setSession] = useState<Session | null>(null);
  const [activation, setActivation] = useState(0);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  const active =
    !disabled &&
    session &&
    session.action === action &&
    sameIdentity(session.provider, config.provider?.identity) &&
    sameIdentity(session.guard, config.guard?.identity)
      ? session.stage
      : null;

  useLayoutEffect(() => {
    if (session && !active) setSession(null);
  }, [session, active]);

  function close() {
    setSession(null);
  }

  function start(stage: Session["stage"]) {
    setSession({
      stage,
      action,
      provider: config.provider?.identity,
      guard: config.guard?.identity,
    });
  }

  async function execute() {
    if (busy.current || disabled || element.current?.matches(":disabled"))
      return;

    if (!action) {
      start("action");

      return;
    }

    close();
    busy.current = true;
    setPending(true);
    try {
      await action();
    } catch (error) {
      if (onActivationError) onActivationError(error);
      else window.reportError(error);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  function activate() {
    if (
      (!action && !config.provider) ||
      disabled ||
      busy.current ||
      active === "guard" ||
      element.current?.matches(":disabled")
    )
      return;

    setActivation((value) => value + 1);
    if (active === "action") close();
    else if (config.guard) start("guard");
    else void execute();
  }

  function approve() {
    if (active === "guard") void execute();
  }

  const guard = {
    anchor: element,
    id: id + "-guard",
    open: active === "guard",
    close,
  };
  const provider = {
    anchor: element,
    id: id + "-action",
    open: active === "action",
    close,
  };
  const attributes =
    config.guard && !provider.open
      ? config.guard.attributes(guard)
      : config.provider?.attributes(provider);
  const descriptions: string[] = [];
  const attachments: ReactNode[] = [];
  for (const [key, behavior] of config.attachments) {
    const attachmentId = id + "-" + key;
    if (behavior.claim === "observer" && behavior.describes)
      descriptions.push(attachmentId);

    attachments.push(
      <Fragment key={key}>
        {behavior.claim === "activator"
          ? behavior.render(element, activate)
          : behavior.render({
              anchor: element,
              id: attachmentId,
              activation,
              suppressed: disabled || pending || !!active,
            })}
      </Fragment>,
    );
  }

  return {
    element,
    activate,
    description: descriptions.join(" "),
    ...attributes,
    surfaces: (
      <>
        {attachments}
        {config.guard?.render(guard, approve)}
        {config.provider?.render(provider)}
      </>
    ),
  };
}

interface Interactive {
  identity: readonly unknown[];
  attributes: (surface: Surface) => {
    controls: string;
    expanded: boolean;
    popup?: "dialog";
  };
}

interface Session {
  stage: "guard" | "action";
  action?: Action;
  provider?: readonly unknown[];
  guard?: readonly unknown[];
}

function sameIdentity(
  previous?: readonly unknown[],
  current?: readonly unknown[],
) {
  if (!previous || !current) return previous === current;

  return (
    previous.length === current.length &&
    previous.every((part, index) => Object.is(part, current[index]))
  );
}
