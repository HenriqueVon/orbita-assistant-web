// __Host- cookies must be Secure, have Path=/ and no Domain, so a subdomain cannot set or overwrite them. HttpOnly
// keeps them away from JavaScript.
export const ACCESS_COOKIE = '__Host-app_at';
export const REFRESH_COOKIE = '__Host-app_rt';

// The API does not return the refresh token lifetime and enforces it itself. The cookie lasts 30 days and is
// replaced on every refresh. Match the refresh token lifetime of your API.
const REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

// The session cookies are Strict: they stay off every cross-site request.
type SameSite = 'Strict' | 'Lax';

function serialize(name: string, value: string, maxAge: number, sameSite: SameSite): string {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=${sameSite}`;
}

type Tokens = { accessToken: string; refreshToken: string; expiresIn: number };

export function setTokenCookies(headers: Headers, tokens: Tokens): void {
  headers.append('Set-Cookie', serialize(ACCESS_COOKIE, tokens.accessToken, tokens.expiresIn, 'Strict'));
  headers.append('Set-Cookie', serialize(REFRESH_COOKIE, tokens.refreshToken, REFRESH_COOKIE_MAX_AGE, 'Strict'));
}

export function clearTokenCookies(headers: Headers): void {
  headers.append('Set-Cookie', serialize(ACCESS_COOKIE, '', 0, 'Strict'));
  headers.append('Set-Cookie', serialize(REFRESH_COOKIE, '', 0, 'Strict'));
}


export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;

    if (part.slice(0, separator).trim() === name) {
      const value = part.slice(separator + 1).trim();
      return value === '' ? null : value;
    }
  }

  return null;
}
