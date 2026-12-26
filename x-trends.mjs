// All production traffic shares a single durable record. Never vary its ID by input.
export const interval = 3 * 60 * 60 * 1000;
const month = 30 * 24 * 60 * 60 * 1000;
const endpoint = 'https://api.x.com/2/trends/by/woeid/1?max_trends=50';

export async function loadTrends(storage, token, request = fetch, now = Date.now()) {
  if (!token?.trim()) return { error: 'unconfigured' };
  const kv = storage.kv;
  const last = kv.get('budget');
  const sample = kv.get('sample');
  const fallback = sample && now - sample.time < 2 * interval ? sample : null;
  // A missing or invalid budget must not reopen spending on a populated store.
  if (
    (!last && sample) ||
    (last &&
      (!Array.isArray(last.calls) || !last.calls.length || !last.calls.every(Number.isFinite)))
  )
    return { error: 'paused' };
  const calls = last?.calls ?? [];
  if (now < (last?.until ?? 0) || now - calls.at(-1) < interval) {
    return fallback || { error: last?.error ?? 'waiting' };
  }
  const recent = calls.filter((t) => now - t < month);
  if (recent.length >= 240) return fallback || { error: 'paused' };

  // No await between reading and reserving. Persist the attempt before network I/O.
  const budget = { calls: [...recent, now], until: now + interval };
  kv.put('budget', budget);
  if (sample && !fallback) kv.delete('sample');
  await storage.sync();
  let error = 'network';
  try {
    const res = await request(endpoint, {
      headers: { Authorization: 'Bearer ' + token.trim() },
      redirect: 'error',
      signal: AbortSignal.timeout(6500),
    });
    error = res.ok ? 'empty-response' : 'upstream-' + res.status;
    if (res.ok) {
      const { data } = await res.json();
      const names = [
        ...new Set(
          data
            .map((t) => t?.trend_name)
            .filter((name) => typeof name === 'string' && name.trim() && name.length <= 100),
        ),
      ].slice(0, 50);
      if (names.length) {
        const fresh = { time: now, names };
        kv.put('sample', fresh);
        return fresh;
      }
    } else if ([400, 401, 402, 403, 429].includes(res.status)) {
      budget.until = now + 86400000;
      error = 'paused-' + res.status;
    }
  } catch {
    // Do not log the outgoing request, upstream error body, or authorization header.
  }
  kv.put('budget', { ...budget, error });
  return fallback || { error };
}
