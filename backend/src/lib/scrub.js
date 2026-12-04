// Sentry's beforeSend: what leaves the server is the error's type (plus code), its stack,
// the route without its query string, a request id and an anonymous user id. Nothing else:
// no bodies, cookies, headers, query strings, emails, IPs or error messages
// (a message can carry an amount or a name). Pure, so it's tested on its own.
function stripQuery(url) {
  return typeof url === 'string' ? url.split('?')[0] : undefined;
}

function scrubEvent(event) {
  const out = { ...event };
  if (event.request) {
    out.request = {};
    if (event.request.method) out.request.method = event.request.method;
    const url = stripQuery(event.request.url);
    if (url) out.request.url = url;
  }
  if (event.user) {
    out.user = event.user.id ? { id: event.user.id } : {};
  }
  const code = event.tags?.errCode;
  if (event.exception?.values) {
    out.exception = {
      ...event.exception,
      values: event.exception.values.map((v) => ({ ...v, value: code ? `${v.type} ${code}` : v.type })),
    };
  }
  if (event.message) out.message = '[scrubbed]';
  delete out.extra;
  delete out.breadcrumbs;
  if (event.contexts) out.contexts = event.contexts.runtime ? { runtime: event.contexts.runtime } : {};
  return out;
}

module.exports = { scrubEvent };
