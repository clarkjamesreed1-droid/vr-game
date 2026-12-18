// Developer name tag (since build 54): only the game's maker has it.
//
// The maker opens the game once with ?dev=THEIRCODE in the link. The code
// itself is NOT in this file, only its SHA-256 fingerprint, so reading the
// code on GitHub does not give it away. A right code is remembered on the
// headset (localStorage 'hush.dev') and checked again at every start. Then
// the pose sends dv:1 and everyone else sees a gold DEVELOPER label on the
// name tag.
export const DEV_HASH = 'a23bcf25d500d65aa33eb51a74663ad1ea5dbae34caba72c378921afa47cf5a6';

export async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function isDevCode(code) {
  if (!code || typeof code !== 'string' || !globalThis.crypto?.subtle) return false;
  return (await sha256Hex(code.trim().toUpperCase())) === DEV_HASH;
}

// Check the link (?dev=...) and the saved code. Resolves true for the maker.
// ?dev=off forgets it on this headset.
export async function checkDev(params, storage = globalThis.localStorage) {
  const fromLink = params.get('dev');
  if (fromLink === 'off') { storage?.removeItem('hush.dev'); return false; }
  if (fromLink && (await isDevCode(fromLink))) { storage?.setItem('hush.dev', fromLink.trim().toUpperCase()); return true; }
  return isDevCode(storage?.getItem('hush.dev') || '');
}
