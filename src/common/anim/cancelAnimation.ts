export function cancelAnimation(animation: Animation) {
  // Replaying replaces finished; observe the current promise before canceling.
  animation.finished.catch((error: unknown) => {
    if (
      typeof error !== "object" ||
      error === null ||
      !("name" in error) ||
      error.name !== "AbortError"
    )
      throw error;
  });
  animation.cancel();
}
