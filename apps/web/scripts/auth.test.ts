import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkPassword,
  createTemporaryPassword,
  hashPassword,
  isValidLogin,
  normalizeLogin,
  verifyPassword,
} from '@ai-course/core/auth';

test('логин нормализуется и проверяется по правилам', () => {
  assert.equal(normalizeLogin('  Ivan.Petrov '), 'ivan.petrov');
  assert.equal(isValidLogin('ivan'), true);
  assert.equal(isValidLogin('ivan.petrov-2'), true);
  assert.equal(isValidLogin('a'), false);
  assert.equal(isValidLogin('иван'), false);
  assert.equal(isValidLogin('ivan petrov'), false);
  assert.equal(isValidLogin('.ivan'), false);
  assert.equal(isValidLogin('a'.repeat(33)), false);
});

test('политика паролей ловит слабые варианты', () => {
  assert.equal(checkPassword('123456', 'ivan'), 'too-short');
  assert.equal(checkPassword('IVANIVANIVAN', 'ivanivanivan'), 'same-as-login');
  assert.equal(checkPassword('qwerty12345', 'someone'), 'too-common');
  assert.equal(checkPassword('Kurs-AI-2026-x7', 'ivan'), null);
});

test('хеш пароля проверяется и не совпадает с исходником', async () => {
  const hash = await hashPassword('Kurs-AI-2026-x7');

  assert.equal(hash.includes('Kurs-AI-2026-x7'), false);
  assert.equal(await verifyPassword('Kurs-AI-2026-x7', hash), true);
  assert.equal(await verifyPassword('Kurs-AI-2026-x8', hash), false);
  assert.equal(await verifyPassword('Kurs-AI-2026-x7', null), false);
  assert.equal(await verifyPassword('Kurs-AI-2026-x7', 'broken'), false);
});

test('хеши одного пароля различаются из-за соли', async () => {
  const first = await hashPassword('Kurs-AI-2026-x7');
  const second = await hashPassword('Kurs-AI-2026-x7');

  assert.notEqual(first, second);
});

test('временный пароль пригоден для диктовки', () => {
  const password = createTemporaryPassword();

  assert.equal(password.length, 12);
  assert.match(password, /^[abcdefghjkmnpqrstuvwxyz23456789]+$/);
});
