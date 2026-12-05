import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmail, validateFeedbackInput } from '../site/js/feedback-validation.mjs';

test('normalizeEmail trims and lowercases email', () => {
  assert.equal(normalizeEmail('  User@Example.COM '), 'user@example.com');
});

test('validateFeedbackInput accepts valid ios and android payloads', () => {
  const res = validateFeedbackInput({
    name: 'Tendai Moyo',
    email: 'Tendai@example.co.zw',
    phone: '+263 77 123 4567',
    platform: 'android',
    feedback: 'Love the offline PDF quotes, would like dark mode.',
    termsAccepted: true,
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.email, 'tendai@example.co.zw');
    assert.equal(res.data.platform, 'android');
  }
});

test('validateFeedbackInput rejects missing termsAccepted or invalid platform', () => {
  const noTerms = validateFeedbackInput({
    name: 'Tendai Moyo',
    email: 'tendai@example.co.zw',
    platform: 'ios',
    feedback: 'Great app for quick quotes.',
    termsAccepted: false,
  });
  assert.equal(noTerms.ok, false);

  const badPlatform = validateFeedbackInput({
    name: 'Tendai Moyo',
    email: 'tendai@example.co.zw',
    platform: 'windows',
    feedback: 'Great app for quick quotes.',
    termsAccepted: true,
  });
  assert.equal(badPlatform.ok, false);
});
