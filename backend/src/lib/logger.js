// One JSON line per event on stdout, so Render (or any log tool) can search by field.
// Never pass error messages, request bodies, query strings, emails or amounts here
// (docs/superpowers/specs/2026-12-04-scaling-basics-design.md).
const quiet = process.env.NODE_ENV === 'test';
const toStdout = (line) => process.stdout.write(`${JSON.stringify(line)}\n`);
let sink = null; // tests capture lines through setSink, even when quiet

function write(level, msg, fields) {
  const line = { time: new Date().toISOString(), level, msg, ...fields };
  if (sink) sink(line);
  else if (!quiet) toStdout(line);
}

const log = {
  info: (msg, fields) => write('info', msg, fields),
  warn: (msg, fields) => write('warn', msg, fields),
  error: (msg, fields) => write('error', msg, fields),
  setSink(fn) {
    sink = fn;
  },
  resetSink() {
    sink = null;
  },
};

// What may be logged about an error: its type, code and stack, never its message
// (a message can contain an amount, a name or a field value).
function errorFields(err) {
  const fields = { errName: err?.name || 'Error' };
  if (err?.code !== undefined) fields.errCode = String(err.code);
  // Only the frame lines ("    at …"): a stack starts with the whole message, which can
  // span many lines (Prisma prints the query's arguments there).
  if (err?.stack) fields.stack = String(err.stack).split('\n').filter((l) => /^\s+at /.test(l)).join('\n');
  return fields;
}

module.exports = { log, errorFields };
