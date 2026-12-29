// Réglages de la musique, playlist et fichiers audio du site.
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { DEFAULT_PREFS, nextTrack, parsePrefs, TRACKS, tracksOf } from '../src/store/music.ts';

const file = (src: string) => new URL('../public' + src, import.meta.url);

test('chaque morceau et chaque son existe, et reste sous 5 Mo', () => {
  const sounds = ['move.wav', 'capture.wav', 'check.wav', 'defeat.wav', 'draw.wav', 'victory.mp3', 'tick.wav', 'tab.wav'].map((f) => '/sounds/' + f);
  for (const src of [...TRACKS.map((t) => t.src), ...sounds]) {
    assert.ok(existsSync(file(src)), src);
    const { size } = statSync(file(src));
    assert.ok(size > 5_000 && size < 5_000_000, `${src} : ${size}`);
  }
  assert.equal(new Set(TRACKS.map((t) => t.id)).size, TRACKS.length);
});

test('ambiance Focus par défaut, en partie et dans les menus', () => {
  assert.equal(DEFAULT_PREFS.game, 'focus');
  assert.equal(DEFAULT_PREFS.menu, 'focus');
  assert.equal(tracksOf('focus').length, 4);
  assert.equal(tracksOf('sigma').length, 1);
  assert.equal(tracksOf('classique').length, 13);
});

test('sans réglage enregistré : valeurs par défaut', () => {
  for (const t of [null, 'pas du json', '42']) assert.deepEqual(parsePrefs(t), DEFAULT_PREFS);
});

test('réglages valides gardés, anciens réglages compris', () => {
  const p = { on: false, volume: 0.8, game: 'classique', menu: 'sigma' };
  assert.deepEqual(parsePrefs(JSON.stringify(p)), p);
  assert.deepEqual(parsePrefs(JSON.stringify({ on: false, track: 'focus', volume: 0.5 })), { ...DEFAULT_PREFS, on: false, volume: 0.5 });
});

test('valeurs abîmées corrigées une par une', () => {
  assert.deepEqual(parsePrefs(JSON.stringify({ on: 'oui', game: 'rock', volume: 7 })), { ...DEFAULT_PREFS, volume: 1 });
  assert.equal(parsePrefs(JSON.stringify({ volume: -3 })).volume, 0);
  assert.equal(parsePrefs(JSON.stringify({ volume: 'fort' })).volume, DEFAULT_PREFS.volume);
});

test('morceau suivant : toute la playlist, puis on recommence, sans changer d\u2019ambiance', () => {
  const list = tracksOf('classique');
  let t = list[0];
  const heard = list.map(() => { const id = t.id; t = nextTrack(t.id); return id; });
  assert.deepEqual(heard, list.map((x) => x.id));
  assert.equal(t.id, list[0].id);
  assert.equal(nextTrack(list[0].id, -1).id, list[list.length - 1].id);
  assert.equal(nextTrack('sigma').id, 'sigma');
});
