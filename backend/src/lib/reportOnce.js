// Runs fn at most once per `everyMs` for each name, per process. Used so an outage
// (every request failing) sends one report, not thousands.
const last = new Map();

function reportOnce(name, everyMs, fn, now = Date.now) {
  const t = now();
  const prev = last.get(name);
  if (prev !== undefined && t - prev < everyMs) return;
  last.set(name, t);
  fn();
}

reportOnce.reset = () => last.clear();

module.exports = { reportOnce };
