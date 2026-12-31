/** The parts of the browser that the session module moves the page with; tests replace them. */
export const browser = {
  hostname: () => window.location.hostname,
  origin: () => window.location.origin,
  replace: (url: string) => window.location.replace(url),
  reload: () => window.location.reload(),
}
