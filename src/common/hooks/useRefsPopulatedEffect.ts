import { useRef } from "react";
import { EffectCallback, useEffect } from "react";

export function useRefsPopulatedEffect(
  callback: EffectCallback,
  refs: React.MutableRefObject<any>[],
) {
  const refData = useRef({
    intervalHandle: undefined as ReturnType<typeof setInterval> | undefined,
    effectRan: false,
    cleanup: (() => {}) as ReturnType<EffectCallback>,
  });

  useEffect(() => {
    if (!refData.current.effectRan) {
      refData.current.intervalHandle = setInterval(() => {
        if (!refData.current.effectRan && refs.every((ref) => ref.current)) {
          refData.current.cleanup = callback();
          refData.current.effectRan = true;
          clearInterval(refData.current.intervalHandle);
        }
      }, 1);
    }

    return () => {
      clearInterval(refData.current.intervalHandle);
      // eslint-disable-next-line react-hooks/exhaustive-deps
      refData.current.cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, refs);
}
