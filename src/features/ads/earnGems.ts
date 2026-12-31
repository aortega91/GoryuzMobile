/** Opens the "Gana gemas" sheet (EarnGemsHost, mounted once in Home) from anywhere. */

type Listener = () => void;
const listeners = new Set<Listener>();

export function requestEarnGems(): void {
  listeners.forEach(l => l());
}

export function subscribeEarnGems(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
