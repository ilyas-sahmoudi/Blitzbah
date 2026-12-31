// Réglages de la musique, playlist et fichiers audio du site.
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { DEFAULT_PREFS, MOMENTS, MOODS, nextTrack, parsePrefs, TRACKS, tracksOf, tracksOfMoment } from '../src/store/music.ts';
import { momentOf } from '../src/game/moment.ts';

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

test('musique de Blitzbah par défaut : le thème dans les menus, la playlist Match en partie', () => {
  assert.equal(DEFAULT_PREFS.game, 'match');
  assert.equal(DEFAULT_PREFS.menu, 'blitzbah');
  assert.equal(tracksOf('blitzbah').length, 1);
  assert.equal(tracksOf('match').length, 30);
  for (const m of MOMENTS) assert.equal(tracksOfMoment(m.id).length, 5, m.id);
  // seulement la musique faite pour Blitzbah
  assert.equal(TRACKS.length, 31);
  assert.deepEqual(MOODS.map((m) => m.id), ['blitzbah', 'match']);
});

test('sans réglage enregistré : valeurs par défaut', () => {
  for (const t of [null, 'pas du json', '42']) assert.deepEqual(parsePrefs(t), DEFAULT_PREFS);
});

test('réglages valides gardés, anciens réglages compris', () => {
  const p = { on: false, volume: 0.8, game: 'blitzbah', menu: 'match' };
  assert.deepEqual(parsePrefs(JSON.stringify(p)), p);
  // les ambiances retirées (Focus, Sigma, Classique) redonnent la musique de Blitzbah
  assert.deepEqual(parsePrefs(JSON.stringify({ on: true, volume: 0.4, game: 'classique', menu: 'sigma' })), { ...DEFAULT_PREFS, volume: 0.4 });
  assert.deepEqual(parsePrefs(JSON.stringify({ on: false, track: 'focus', volume: 0.5 })), { ...DEFAULT_PREFS, on: false, volume: 0.5 });
});

test('valeurs abîmées corrigées une par une', () => {
  assert.deepEqual(parsePrefs(JSON.stringify({ on: 'oui', game: 'rock', volume: 7 })), { ...DEFAULT_PREFS, volume: 1 });
  assert.equal(parsePrefs(JSON.stringify({ volume: -3 })).volume, 0);
  assert.equal(parsePrefs(JSON.stringify({ volume: 'fort' })).volume, DEFAULT_PREFS.volume);
});

test('morceau suivant : toute la playlist, puis on recommence, sans changer d\u2019ambiance', () => {
  const list = tracksOfMoment('ouverture');
  let t = list[0];
  const heard = list.map(() => { const id = t.id; t = nextTrack(t.id); return id; });
  assert.deepEqual(heard, list.map((x) => x.id));
  assert.equal(t.id, list[0].id);
  assert.equal(nextTrack(list[0].id, -1).id, list[list.length - 1].id);
  assert.equal(nextTrack('blitzbah-theme').id, 'blitzbah-theme');
});

test('playlist Match : le morceau suivant reste dans le même moment de la partie', () => {
  const list = tracksOfMoment('tension');
  let t = list[0];
  for (let i = 0; i < list.length; i++) { assert.equal(t.moment, 'tension'); t = nextTrack(t.id); }
  assert.equal(t.id, list[0].id);
});

test('moment de la partie', () => {
  const base = { plies: 0, check: false, finished: false, fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' };
  assert.equal(momentOf(base), 'ouverture');
  assert.equal(momentOf({ ...base, plies: 30 }), 'milieu');
  assert.equal(momentOf({ ...base, plies: 30, check: true }), 'tension');
  assert.equal(momentOf({ ...base, plies: 30, myClock: 20000 }), 'zeitnot');
  assert.equal(momentOf({ ...base, plies: 30, myColor: 'w', score: 400 }), 'avantage');
  assert.equal(momentOf({ ...base, plies: 30, myColor: 'b', score: 400 }), 'tension');
  assert.equal(momentOf({ ...base, plies: 50, fen: '8/5k2/8/3r4/8/2R5/5K2/8 w - - 0 50' }), 'finale');
});
