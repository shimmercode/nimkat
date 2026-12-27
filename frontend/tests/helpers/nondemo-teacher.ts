// Stage 6.7 continuation: non-demo fixtures for Playwright specs.
// - Profile + class rows are created ONLY by the guarded backend CLI in a disposable database (IDs are generated).
// - Approval goes through the REAL onboarding submit and the REAL admin review route. No approval shortcut.
// - No demo IDs (1-7) are used. No runtime auth bypass. The helper refuses to run without explicit test flags.
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {request as factory, expect, type APIRequestContext} from '@playwright/test';
import onboarding from '../../../backend/tests/helpers/onboarding.js';

const backendRoot = fileURLToPath(new URL('../../../backend', import.meta.url));
const cliPath = path.join(backendRoot, 'tests/support/nondemo-fixture-cli.js');
const demoTeacherIds = [1, 2, 3, 4, 5, 6, 7];

export type FixtureProfile = {tag: string; teacherId: number; classId: number; teacherName: string; classTitle: string};
export type AdminHandle = {api: APIRequestContext; headers: Record<string, string>};

function requireDisposableEnv() {
  const env = process.env;
  if (env.NODE_ENV !== 'test' && env.NODE_ENV !== 'development') throw new Error('Fixture refused: NODE_ENV must be explicitly test or development');
  if (env.NIMKAT_E2E_FIXTURES !== '1') throw new Error('Fixture refused: NIMKAT_E2E_FIXTURES=1 is required');
  if (!env.NIMKAT_DATA_DIR || !path.isAbsolute(env.NIMKAT_DATA_DIR)) throw new Error('Fixture refused: NIMKAT_DATA_DIR must be the absolute disposable database directory');
}

function runCli(action: 'create' | 'cleanup' | 'create-parent' | 'cleanup-parent', tag: string, extra: string[] = []): any {
  requireDisposableEnv();
  const r = spawnSync(process.execPath, [cliPath, action, tag, ...extra], {env: process.env, encoding: 'utf8'});
  if (r.status !== 0) throw new Error(`fixture ${action} failed (exit ${r.status}): ${r.stderr}`);
  return JSON.parse(r.stdout.trim().split('\n').pop() as string);
}

/** Unique, valid tag for one spec run ([a-z0-9] only). */
export function newFixtureTag(prefix: string) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Unseeded mobile for a fixture teacher account (OTP creates the account on first login). */
export function fixtureMobile() {
  return '0919' + String(Date.now() % 10_000_000).padStart(7, '0');
}

/** Creates an UNAPPROVED non-demo profile and its class in the disposable DB. Hidden until real approval. */
export function createFixtureProfile(tag: string): FixtureProfile {
  const f = runCli('create', tag);
  if (demoTeacherIds.includes(f.teacherId)) throw new Error('Fixture refused: generated teacher ID is a demo ID');
  return f as FixtureProfile;
}

/** Removes fixture rows only if unreferenced. Referenced rows are retained (reported by the CLI). */
export function cleanupFixtureProfile(tag: string) {
  return runCli('cleanup', tag);
}

/** Ensures a published agreement exists. Returns the agreement and whether this call published one (caller restores). */
export async function ensurePublishedAgreement(admin: AdminHandle) {
  const desk = await (await admin.api.get('/api/admin/teaching', {headers: admin.headers})).json();
  let agreement = desk.agreement;
  let changed = false;
  const previousPublished = !!agreement.published;
  if (!agreement.published) {
    const put = await admin.api.put('/api/admin/teaching/agreement', {headers: admin.headers, data: {version: agreement.version, title: 'توافق‌نامه صرفاً آزمایشی', clauses: onboarding.clauses, published: true}});
    expect(put.ok(), 'publish test agreement').toBeTruthy();
    agreement = (await (await admin.api.get('/api/admin/teaching', {headers: admin.headers})).json()).agreement;
    changed = true;
  }
  return {agreement, changed, previousPublished};
}

/**
 * Restores "no published agreement" after a test published one. The route only appends versions, so this appends an
 * unpublished version with the same text. Audit history is preserved; nothing is deleted.
 */
export async function restoreUnpublishedAgreement(admin: AdminHandle) {
  const got = await admin.api.get('/api/admin/teaching', {headers: admin.headers});
  expect(got.ok(), 'read agreement before restore (authenticated)').toBeTruthy();
  const agreement = (await got.json()).agreement;
  const put = await admin.api.put('/api/admin/teaching/agreement', {headers: admin.headers, data: {version: agreement.version, title: agreement.title, clauses: agreement.clauses, published: false}});
  expect(put.ok(), 'restore unpublished agreement state').toBeTruthy();
}

/**
 * Real approval path for an existing fixture profile:
 * OTP login (student-role account; role is not read from the request) -> real onboarding draft/submit
 * under the currently published agreement -> real admin review bound to the generated profile ID and the
 * application version read from the admin list. Returns the teacher's session.
 */
export async function approveFixtureTeacher(baseURL: string, admin: AdminHandle, profileId: number, mobile: string, label = 'fixture') {
  if (demoTeacherIds.includes(profileId)) throw new Error('Fixture refused: demo teacher IDs are never approved as fixtures');
  const {agreement} = await ensurePublishedAgreement(admin);
  const api = await factory.newContext({baseURL});
  const otp = await (await api.post('/api/auth/otp/request', {data: {mobile}})).json();
  expect(otp.devCode, 'Disposable development database required').toBeTruthy();
  expect((await api.post('/api/auth/otp/verify', {data: {mobile, code: otp.devCode}})).ok()).toBeTruthy();
  const cookies = (await api.storageState()).cookies;
  const headers = {'X-CSRF-Token': cookies.find((c) => c.name === 'nk_csrf')!.value};
  const uid = (await (await api.get('/api/auth/me')).json()).user.id;
  const draft = (await (await api.get('/api/teacher/onboarding')).json()).draft;
  const saved = await api.put('/api/teacher/onboarding', {headers, data: {version: draft.version, step: 11, profile: onboarding.profile}});
  expect(saved.ok(), `${label}: onboarding draft saved`).toBeTruthy();
  const savedVersion = (await saved.json()).draft.version;
  const sent = await api.post('/api/teacher/onboarding/submit', {headers, data: {version: savedVersion, agreementVersion: agreement.version, acceptedClauses: [0, 1, 2, 3, 4, 5, 6], attested: true, submissionKey: `pw_${label}_${uid}_${Date.now()}`}});
  expect(sent.ok(), `${label}: onboarding submitted`).toBeTruthy();
  const application = (await (await admin.api.get('/api/admin/teaching', {headers: admin.headers})).json()).applications.find((a: any) => a.user_id === uid);
  expect(application, `${label}: application listed`).toBeTruthy();
  const review = await admin.api.post(`/api/admin/teaching/applications/${uid}/review`, {headers: admin.headers, data: {status: 'approved', teacherId: profileId, version: application.version, profileVerified: true, note: ''}});
  expect(review.ok(), `${label}: real admin review approved the fixture profile`).toBeTruthy();
  return {api, cookies, headers, uid};
}

export type ParentFixture = {tag: string; parentId: number; studentId: number; linkId: string | null; parentName: string; mobile: string};

/**
 * TEST-ONLY parent-role fixture. Creates a parent USER (role=parent) in the disposable database for an existing student.
 * The product has no public path that creates a parent, so this is the only way to exercise the real parent panel.
 * It is never reachable over HTTP; the CLI runs only with NODE_ENV test/development and NIMKAT_E2E_FIXTURES=1.
 * Pass `unlinked` to create the user without an access link, so the family invitation flow creates the link.
 */
export function createParentFixture(tag: string, studentId: number, {unlinked = false}: {unlinked?: boolean} = {}): ParentFixture {
  if (!Number.isSafeInteger(studentId) || studentId < 1) throw new Error('Fixture refused: studentId must be a positive integer');
  const f = runCli('create-parent', tag, [String(studentId), ...(unlinked ? ['unlinked'] : [])]);
  return f as ParentFixture;
}

/** Removes the parent fixture only when nothing references it. Referenced rows are retained (reported by the CLI). */
export function cleanupParentFixture(tag: string) {
  return runCli('cleanup-parent', tag);
}
