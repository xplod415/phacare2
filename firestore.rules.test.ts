import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules enforces global default deny and rules_version 2', () => {
  assert.match(rulesContent, /rules_version = '2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
});

test('firestore.rules covers all blueprint collections and enforces owner/list gates', () => {
  for (const col of ['users', 'seniors', 'bookings', 'carpools']) {
    assert.ok(rulesContent.includes(`match /${col}/`), `Missing match block for ${col}`);
  }
  assert.ok(!rulesContent.includes('allow list: if isSignedIn();'), 'Blanket allow list forbidden');
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'), 'Email verification required');
  assert.ok(rulesContent.includes("existing().status != 'completed'"), 'Terminal state locking required');
  assert.ok(rulesContent.includes('data.seatsTaken == data.participantUids.size()'), 'Carpool seat count invariant required');
});
