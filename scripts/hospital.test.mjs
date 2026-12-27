import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { people, roster, rounds } from '../src/data/hospital.ts';
import { desks, distance, entrance, move, nearby, route, walkable } from '../src/lib/clinic-floor.ts';
import { clinicFor, clinicLinks } from '../src/data/clinic-links.ts';
import { rooms, roomKeys, deviceAt, positionOf, roomDoor, inRoom } from '../src/data/clinic-rooms.ts';

test('Each clinic has two reachable instruments wired to existing laboratories and articles', () => {
  assert.deepEqual(new Set(roomKeys.map((k) => rooms[k].host)), new Set(roster));
  assert.equal(new Set(roomKeys.map((k) => rooms[k].tile)).size, roomKeys.length);
  for (const key of roomKeys) {
    assert.equal(deviceAt(key, roomDoor.x, roomDoor.y), -1);
    const { devices } = rooms[key];
    assert.equal(devices.length, 2);
    assert.equal(new Set(devices.map((device) => device.lab + '#' + device.anchor)).size, 2);
    devices.forEach((device, index) => {
      const target = positionOf(device);
      assert.equal(deviceAt(key, target.x, target.y), index);
      for (let i = 0; i <= 100; i++) {
        const t = i / 100;
        assert.ok(inRoom(roomDoor.x * (1 - t) + target.x * t, roomDoor.y * (1 - t) + target.y * t));
      }
      assert.ok(existsSync(new URL('../src/pages/lab/' + device.lab + '.astro', import.meta.url)), device.lab);
      assert.ok(
        existsSync(new URL('../src/content/concepts/' + device.topic + '.md', import.meta.url)),
        device.topic,
      );
    });
  }
});

test('Clinic map and directory share a unique portrait and an existing exercise for each visitor', () => {
  assert.equal(roster.length, 7);
  assert.equal(new Set(roster.map((id) => people[id].tile)).size, roster.length);
  for (const id of roster) {
    const { tile, x, y, lines, lab } = people[id];
    assert.ok(Number.isInteger(tile) && tile >= 0 && tile < 7);
    assert.ok(x > 0 && x < 100 && y > 0 && y < 100);
    assert.ok(new Set(lines).size >= 2);
    assert.ok(existsSync(new URL('../src/pages/lab/' + lab + '.astro', import.meta.url)), lab);
  }
});

test('Every stop offers two distinct paths, feedback and a handoff note, covering the entire team', () => {
  assert.deepEqual(new Set(rounds.map((stop) => stop.who)), new Set(roster));
  for (const stop of rounds) {
    assert.equal(new Set(stop.options).size, 2);
    assert.equal(new Set(stop.replies).size, 2);
    assert.ok(stop.options[stop.answer] && stop.replies[stop.answer] && stop.note);
  }
});

test('The intern can walk from the door and all seven stations to every desk without crossing furniture', () => {
  for (const who of roster) {
    const end = desks[who];
    assert.equal(nearby(end), who);
    for (const start of [entrance, ...Object.values(desks)]) {
      let last = start;
      for (const point of route(start, end)) {
        const steps = Math.ceil(distance(last, point));
        for (let i = 0; i < steps; i++) {
          assert.ok(
            walkable({
              x: last.x + ((point.x - last.x) * i) / steps,
              y: last.y + ((point.y - last.y) * i) / steps,
            }),
          );
        }
        last = point;
      }
      assert.deepEqual(last, end);
    }
  }
  assert.equal(nearby(entrance), null);
  assert.ok(move(entrance, 0, -500).y > 380);
  assert.equal(route(entrance, { x: 497, y: 302 }).length, 0);
  assert.ok(walkable(move(entrance, 2000, 2000)));
});

test('Every clinic topic comes from a real article and has a link back to the correct station', () => {
  for (const { key, topics } of clinicLinks) {
    assert.ok(topics.length >= 3);
    for (const { slug } of topics) {
      assert.ok(existsSync(new URL('../src/content/concepts/' + slug + '.md', import.meta.url)), slug);
      assert.ok(clinicFor(slug).some((s) => s.key === key));
    }
  }
  assert.equal(clinicFor('real-ear-measurement')[0].key, 'zhao');
  assert.ok(clinicFor('cochlear-implant').length >= 2);
});
