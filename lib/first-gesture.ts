// iOS/Android: apps may start sound whenever they like; only browsers wait for a first touch.
export function hasUserGesture(): boolean {
  return true;
}

export function onFirstGesture(_callback: () => void): () => void {
  return () => {};
}
