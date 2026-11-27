const { test } = require('node:test');
const assert = require('node:assert/strict');
const { periodInput, artworkInput, InputError } = require('../src/validation');

test('single-year periods default their end year; BC years and year zero are valid', () => {
  assert.equal(periodInput({ name: ' Ancient ', startYear: -3500 }).endYear, -3500);
  assert.equal(periodInput({ name: 'Event', startYear: 0 }).startYear, 0);
  assert.equal(periodInput({ name: ' Ancient ', startYear: -3500 }).name, 'Ancient');
});
test('reject invalid dates, empty fields, invalid relationships and reversed ranges', () => {
  for (const year of [NaN, Infinity, '1500', 1500.5, undefined]) {
    assert.throws(() => artworkInput({ title: 'Art', artist: 'Artist', year }), InputError);
  }
  assert.throws(() => periodInput({ name: 'Period', startYear: 1600, endYear: 1400 }), InputError);
  assert.throws(() => artworkInput({ title: ' ', artist: 'Artist', year: 1500 }), InputError);
  assert.throws(() => artworkInput({ title: 'Art', artist: 'Artist', year: 1500, periodId: 'temp-id' }), InputError);
});
test('only editable fields reach MongoDB and empty relationships normalize to null', () => {
  const artwork = artworkInput({ title: 'Art', artist: 'Artist', year: 1500, periodId: '', $set: { year: 12 }, _id: 'unsafe' });
  assert.equal(artwork.periodId, null);
  assert.equal(artwork.year, 1500);
  assert.equal(artwork.$set, undefined);
  assert.equal(artwork._id, undefined);
});

test('era and event categories persist explicitly while older records stay compatible', () => {
  const payload = { name: 'World War I', startYear: 1917, endYear: 1918 };
  assert.equal(periodInput({ ...payload, kind: 'event' }).kind, 'event');
  assert.equal(periodInput({ ...payload, kind: 'era' }).kind, 'era');
  assert.equal(Object.hasOwn(periodInput(payload), 'kind'), false);
  assert.throws(() => periodInput({ ...payload, kind: 'other' }), InputError);
});

test('references round-trip for artworks, eras and events, while older updates keep existing links', () => {
  const references = [{ label: ' Wikipedia ', url: ' https://en.wikipedia.org/wiki/Art ' }, { url: 'https://example.com/sketch?id=2' }];
  const art = { title: 'Art', artist: 'Artist', year: 1500 };
  const period = { name: 'Era', startYear: 1400, endYear: 1600 };
  const expected = [{ label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Art' }, { label: '', url: 'https://example.com/sketch?id=2' }];
  assert.deepEqual(artworkInput({ ...art, references }).references, expected);
  assert.deepEqual(periodInput({ ...period, references, kind: 'era' }).references, expected);
  assert.deepEqual(periodInput({ ...period, references, kind: 'event' }).references, expected);
  assert.equal(Object.hasOwn(artworkInput(art), 'references'), false);
  assert.equal(Object.hasOwn(periodInput(period), 'references'), false);
  assert.deepEqual(artworkInput({ ...art, references: [] }).references, []);
});

test('reference links reject executable URLs, credentials, oversized lists and malformed data', () => {
  const art = { title: 'Art', artist: 'Artist', year: 1500 };
  for (const references of [null, {}, [null], [{ url: 'javascript:alert(1)' }], [{ url: 'data:text/html,hello' }], [{ url: 'https://user:secret@example.com/' }], [{ url: '' }], [{ url: 'https://example.com', label: 1 }], Array.from({ length: 31 }, () => ({ url: 'https://example.com' }))]) {
    assert.throws(() => artworkInput({ ...art, references }), InputError);
  }
});

test('MongoDB schemas retain reference links without generating separate item IDs', () => {
  const Artwork = require('../src/models/Artwork').default;
  const ArtPeriod = require('../src/models/ArtPeriod').default;
  const references = [{ label: 'Sketch', url: 'https://example.com/sketch' }];
  const artwork = new Artwork({ title: 'Art', artist: 'Artist', year: 1500, references });
  const period = new ArtPeriod({ name: 'Era', startYear: 1400, endYear: 1600, references });
  assert.deepEqual(artwork.toObject().references, references);
  assert.deepEqual(period.toObject().references, references);
  assert.deepEqual(new Artwork({ title: 'Old art', artist: 'Artist', year: 1500 }).toObject().references, []);
});
