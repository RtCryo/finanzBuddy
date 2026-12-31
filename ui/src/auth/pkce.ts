/** OAuth 2.0 PKCE with S256 (RFC 7636). */

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/** 256 random bits, used for the state and the code verifier. */
export function randomValue() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)))
}

export async function challengeFor(verifier: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}
