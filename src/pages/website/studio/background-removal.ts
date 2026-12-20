/** One-click background removal is OPTIONAL and pluggable. Nothing is installed by default (button stays disabled).
 *
 * To add one later, call registerBackgroundRemover() at start-up with any implementation, e.g. a self-hosted model
 * (@imgly/background-removal) or a server endpoint. It receives the photo and must return a PNG with transparency.
 * Keep it opt-in: product photos are the shop's own and must not be sent to third parties without the owner agreeing. */
export type BackgroundRemover = { name: string; remove: (image: Blob) => Promise<Blob> };

let remover: BackgroundRemover | null = null;

export function registerBackgroundRemover(r: BackgroundRemover | null) {
  remover = r;
}

export function backgroundRemover(): BackgroundRemover | null {
  return remover;
}
