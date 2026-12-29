/**
 * Opens an internal route in a new browser tab on the web, or in the current
 * window inside the Tauri desktop shell (where WebView2 blocks `_blank` tabs)
 * and when a browser popup blocker rejects `window.open`.
 */
export function openInAppOrTab(url: string): void {
  if (typeof window === 'undefined') return
  const isTauri = '__TAURI__' in window || '__TAURI_INTERNALS__' in window
  if (isTauri) {
    window.location.assign(url)
    return
  }
  const opened = window.open(url, '_blank', 'noopener,noreferrer')
  if (!opened) {
    window.location.assign(url)
  }
}
