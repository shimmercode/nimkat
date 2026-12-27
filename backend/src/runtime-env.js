'use strict';
// Stage 6.4: explicit runtime mode. The API refuses to start unless NODE_ENV is exactly one of the supported values.
// An unset, empty, misspelled or unknown value must never fall back silently to development or test behaviour
// (demo fixtures, returned OTP codes, relaxed cookies). Nothing is read from the database or created before this check.
const SUPPORTED_MODES = Object.freeze(['production', 'development', 'test']);

function resolveRuntimeEnv(env = process.env) {
  const raw = env.NODE_ENV;
  if (raw === undefined || raw === '') return { mode: null, reason: 'NODE_ENV is not set' };
  if (!SUPPORTED_MODES.includes(raw)) return { mode: null, reason: 'NODE_ENV has an unsupported value' };
  return { mode: raw, reason: '' };
}

function assertRuntimeEnv(env = process.env) {
  const { mode, reason } = resolveRuntimeEnv(env);
  if (!mode) {
    throw new Error(
      `[nimkat] refusing to start: ${reason}. Set NODE_ENV=production for the live service, ` +
      'or NODE_ENV=development / NODE_ENV=test for local work and automated tests. ' +
      'No mode is assumed and no data is touched.',
    );
  }
  return mode;
}

module.exports = { SUPPORTED_MODES, resolveRuntimeEnv, assertRuntimeEnv };
