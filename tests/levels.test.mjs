// The exam level shown next to A1-C2 (lib/languages.js). Korean is NIIED's
// TOPIK linkage, Japanese the official JLPT CEFR reference, Chinese the
// owner-chosen HSK 3.0 approximation.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levelLabel, examLevel } from '../lib/languages.js'

test('each language shows its own exam level', () => {
  assert.equal(levelLabel('KO', 'B1'), 'B1 · TOPIK 3')
  assert.equal(levelLabel('JA', 'A1'), 'A1 · JLPT N5')
  assert.equal(levelLabel('JA', 'C1'), 'C1 · JLPT N1')
  assert.equal(levelLabel('ZH', 'A2'), 'A2 · HSK 2–3')
  assert.equal(levelLabel('ZH', 'C2'), 'C2 · HSK 9')
})

test('no exam level falls back to the bare level', () => {
  assert.equal(levelLabel('JA', 'C2'), 'C2') // JLPT stops at C1
  assert.equal(levelLabel('ES', 'B2'), 'B2')
  assert.equal(levelLabel('ZH', 'X9'), 'X9')
  assert.equal(examLevel('FR', 'A1'), '')
  assert.equal(levelLabel('JA', 'Native'), 'Native')
})
