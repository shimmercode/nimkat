'use strict';
// Stage 6.7 fixture CLI. Usage (env: NODE_ENV=test|development, NIMKAT_E2E_FIXTURES=1, NIMKAT_DATA_DIR=<disposable abs dir>):
//   node nondemo-fixture-cli.js create <tag>    -> prints JSON with generated teacherId/classId
//   node nondemo-fixture-cli.js cleanup <tag>   -> removes fixture rows only when unreferenced; prints JSON
const { assertDisposableTarget, createNonDemoFixture, cleanupNonDemoFixture } = require('./nondemo-fixture');
const [, , action, tag] = process.argv;
assertDisposableTarget({ dataDir: process.env.NIMKAT_DATA_DIR });
const db = require('../../src/db');
try {
  if (action === 'create') process.stdout.write(JSON.stringify(createNonDemoFixture(db, { tag })) + '\n');
  else if (action === 'cleanup') process.stdout.write(JSON.stringify(cleanupNonDemoFixture(db, { tag })) + '\n');
  else { process.stderr.write('usage: create|cleanup <tag>\n'); process.exitCode = 2; }
} finally {
  db.close();
}
