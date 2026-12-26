import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTrends, interval } from './x-trends.mjs';

function store() {
  const data = new Map();
  return {
    kv: {
      get: (key) => structuredClone(data.get(key)),
      put: (key, value) => data.set(key, structuredClone(value)),
      delete: (key) => data.delete(key),
    },
    sync: async () => {},
  };
}
const ok = () => Response.json({ data: [{ trend_name: '#Example', tweet_count: 12345 }] });
test('concurrent cold requests and refreshes share a single paid attempt', async () => {
  const storage = store();
  let calls = 0;
  const get = async () => {
    calls++;
    return ok();
  };
  const read = (t) => loadTrends(storage, 'mock', get, t);
  await Promise.all(Array.from({ length: 500 }, () => read(0)));
  assert.deepEqual(await read(interval - 1), { time: 0, names: ['#Example'] });
  assert.equal(calls, 1);
  await read(interval);
  assert.equal(calls, 2);
});
test('30 days of continuous use permit at most 240 attempts', async () => {
  const storage = store();
  let calls = 0;
  for (let t = 0; t < 240 * interval; t += interval / 5)
    await loadTrends(
      storage,
      'mock',
      () => {
        calls++;
        return ok();
      },
      t,
    );
  assert.equal(calls, 240);
});
test('failed authorization and rate limits pause attempts for 24 hours', async () => {
  for (const status of [400, 401, 402, 403, 429]) {
    let calls = 0;
    const storage = store();
    for (let i = 0; i < 8; i++)
      await loadTrends(
        storage,
        'mock',
        () => {
          calls++;
          return new Response(null, { status });
        },
        i * interval,
      );
    assert.equal(calls, 1);
  }
});
test('missing secrets, failed writes, and timeouts never cause repeat charges', async () => {
  let calls = 0;
  const fail = () => {
    calls++;
    throw Error();
  };
  const storage = store();
  await loadTrends(storage, '', fail, 0);
  await assert.rejects(
    loadTrends(
      {
        ...store(),
        sync: async () => {
          throw Error();
        },
      },
      'mock',
      fail,
      0,
    ),
  );
  assert.equal(calls, 0);
  await loadTrends(storage, 'mock', fail, 0);
  await loadTrends(storage, 'mock', fail, interval - 1);
  assert.equal(calls, 1);
});
test('a full rolling budget blocks a call even when the cooldown expired', async () => {
  const storage = store();
  storage.kv.put('budget', { calls: Array(240).fill(1), until: 2 });
  let calls = 0;
  const get = () => { calls++; return ok(); };
  await loadTrends(storage, 'mock', get, interval * 2);
  assert.equal(calls, 0);
  await loadTrends(storage, 'mock', get, 240 * interval + 1);
  assert.equal(calls, 1);
});
