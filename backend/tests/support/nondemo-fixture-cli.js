'use strict';
// Stage 6.7 fixture CLI. Usage (env: NODE_ENV=test|development, NIMKAT_E2E_FIXTURES=1, NIMKAT_DATA_DIR=<disposable abs dir>):
//   node nondemo-fixture-cli.js create <tag>    -> prints JSON with generated teacherId/classId
//   node nondemo-fixture-cli.js cleanup <tag>   -> removes fixture rows only when unreferenced; prints JSON
//   node nondemo-fixture-cli.js create-parent <tag> <studentId> -> parent user + active link (test-only; never over HTTP)
//   node nondemo-fixture-cli.js cleanup-parent <tag> -> removes parent fixture only when unreferenced
const { assertDisposableTarget, createNonDemoFixture, cleanupNonDemoFixture, createParentFixture, cleanupParentFixture } = require('./nondemo-fixture');
const [, , action, tag] = process.argv;
assertDisposableTarget({ dataDir: process.env.NIMKAT_DATA_DIR });
const db = require('../../src/db');
try {
  if (action === 'create') process.stdout.write(JSON.stringify(createNonDemoFixture(db, { tag })) + '\n');
  else if (action === 'cleanup') process.stdout.write(JSON.stringify(cleanupNonDemoFixture(db, { tag })) + '\n');
  else if (action === 'create-parent') process.stdout.write(JSON.stringify(createParentFixture(db, { tag, studentId: Number(process.argv[4]), now: Date.now, unlinked: process.argv[5] === 'unlinked' })) + '\n');
  else if (action === 'cleanup-parent') process.stdout.write(JSON.stringify(cleanupParentFixture(db, { tag })) + '\n');
  else { process.stderr.write('usage: create|cleanup|create-parent|cleanup-parent <tag> [studentId]\n'); process.exitCode = 2; }
} finally {
  db.close();
}
