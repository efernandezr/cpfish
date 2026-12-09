// Builds the Requests the API tests hand to the functions' exported handlers (Plans 3 and 4).
// cookie: the Cookie header of a seeded player (tests/api/helpers/seed.js), or null.
const ORIGIN = 'http://localhost:3000';

export function sendJson(method, path, body, { cookie = null, headers = {} } = {}) {
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body ?? {}),
  });
}

export function postJson(path, body, options = {}) {
  return sendJson('POST', path, body, options);
}

export function get(path, headers = {}) {
  return new Request(`${ORIGIN}${path}`, { headers });
}

export function getAs(path, cookie) {
  return get(path, cookie ? { cookie } : {});
}

// The status, the Cache-Control header and the parsed body of a function's answer (body null for
// an empty answer, a 204).
export async function read(response) {
  const text = await response.text();
  return { status: response.status, cache: response.headers.get('cache-control'), body: text ? JSON.parse(text) : null };
}
