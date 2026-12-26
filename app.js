const $ = (s) => document.querySelector(s),
  cloud = $('#cloud'),
  range = $('input'),
  modal = $('dialog');
const paths = {
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4l13 8-13 8Z',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3h.01',
  moon: 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
  refresh: 'M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16-1l1 2M3 14l1 2a8.5 8.5 0 0 0 16-1',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  sliders: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7ZM13 15h4v4h-4Z',
  pointer: 'M5 4l15 6-7 3-3 7Z',
  check: 'M5 12l5 5 9-10',
};
const icon = (k) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`;
document.querySelectorAll('i').forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
// One bit per feed makes each combination a stable cache key.
const xIndex = platforms.indexOf('X');
const allSources = (1 << platforms.length) - 1;
let selection = allSources;
const selectAll = document.createElement('button');
selectAll.id = 'select-all';
selectAll.innerHTML = 'Select All<i aria-hidden="true">' + icon('check') + '</i>';
selectAll.onclick = () => {
  selection = selection === allSources ? 0 : allSources;
  rank();
};
$('nav').append(selectAll);
const selected = (_, i) => Boolean(selection & (1 << i));
let feeds = platforms.map(() => ({ rows: [], time: 0, saved: true })),
  busy = false,
  words = [],
  layout = [];
platforms.forEach((name, i) => {
  const b = document.createElement('button');
  b.innerHTML =
    [
      '<b class="w">W</b>',
      '<b class="git">GH</b>',
      '<b>Y</b>',
      '<b class="m">m</b>',
      '<b class="d">DEV</b>',
      '<b class="sky">B</b>',
      '<b class="apps">A</b>',
      '<b class="x-mark">𝕏</b>',
    ][i] +
    name +
    '<i aria-hidden="true">' +
    icon('check') +
    '</i>';
  b.setAttribute('aria-label', name);
  b.onclick = () => {
    selection ^= 1 << i;
    rank();
  };
  $('nav').append(b);
});
const stop = new Set(
  'the for how you your and are but with new from this that why has have had not will was who what can now into our all more just about out their its than top after over when one first two these here they them his she her there some off been only every get did don does own like would could should where between using use used way built building make made through show tell ask want need best most day days year years still back may says say said see time other then too before being last really people better let here take world today another going good never without next look guide end might should got big part while much doing goes down thing things which even well right any also each against under work getting starts via just know going set live come start learn make open source'.split(
    ' ',
  ),
);
// New feed arrays invalidate rankings without retaining older snapshots.
const rankCache = new WeakMap();
function ranked(feeds) {
  let cache = rankCache.get(feeds);
  if (!cache) rankCache.set(feeds, (cache = new Map()));
  if (cache.has(selection)) return cache.get(selection);
  const combined = new Map();
  feeds.forEach(({ rows }, i) => {
    if (!selected(null, i)) return;
    const scores = new Map();
    for (const [title, url, count] of rows) {
      const seen = new Set();
      // Preserve X topic names, including hashtags and multi-word phrases.
      const tokens =
        i === xIndex ? [title] : title.replaceAll('A.I.', 'AI').match(/[\p{L}][\p{L}\d]*/gu) || [];
      for (const token of tokens) {
        const k = token.toLowerCase();
        if (
          i !== xIndex &&
          (stop.has(k) ||
            seen.has(k) ||
            (k.length < 3 && !['ai', 'uk', 'us', 'eu', 'vr', 'js', 'go'].includes(k)))
        )
          continue;
        seen.add(k);
        if (!scores.has(k)) scores.set(k, { name: token, score: 0, links: [] });
        const item = scores.get(k);
        item.score += i === xIndex ? (51 - count) / 50 : Math.log2(2 + count);
        item.links.push({ title, url, count, i });
      }
    }
    const max = Math.max(...Array.from(scores.values(), (s) => s.score));
    for (const [k, v] of scores) {
      if (!combined.has(k)) combined.set(k, { ...v, score: 0, links: [] });
      const item = combined.get(k);
      item.score += v.score / max;
      item.links.push(...v.links);
    }
  });
  const result = [...combined.values()].sort((a, b) => b.score - a.score);
  if (cache.size >= 12) cache.delete(cache.keys().next().value);
  cache.set(selection, result);
  return result;
}
let previous;
try {
  const cached = JSON.parse(localStorage.getItem('vc-feeds-v3'));
  if (
    cached?.length === xIndex &&
    cached.every((f) => Array.isArray(f.rows) && Number.isFinite(f.time))
  )
    feeds = [...cached.map((f) => ({ ...f, saved: true })), feeds[xIndex]];
} catch {}
function rank() {
  selectAll.setAttribute(
    'aria-pressed',
    selection === allSources ? 'true' : selection ? 'mixed' : 'false',
  );
  selectAll.title = selection === allSources ? 'Deselect all sources' : 'Select all sources';
  document
    .querySelectorAll('nav button:not(#select-all)')
    .forEach((b, i) => b.setAttribute('aria-pressed', selected(b, i)));
  words = ranked(feeds);
  if (
    previous &&
    (!selected(null, xIndex) || (previous[xIndex].rows.length && feeds[xIndex].rows.length)) &&
    words.length &&
    !words[0].change
  ) {
    const old = new Map(ranked(previous).map((v, i) => [v.name.toLowerCase(), i]));
    const stamp = new Date(previous[0].time).toLocaleString();
    words.slice(0, 120).forEach((v, i) => {
      const before = old.get(v.name.toLowerCase());
      v.change =
        'Rank #' +
        (i + 1) +
        ' · ' +
        (before === undefined
          ? 'New to this sample'
          : before === i
            ? 'Unchanged'
            : (before > i ? 'Up ' : 'Down ') + Math.abs(before - i)) +
        ' since ' +
        stamp;
    });
  }
  if (words.length) range.max = Math.max(10, Math.min(120, Math.floor(words.length / 5) * 5));
  range.disabled = $('#download').disabled = !words.length;
  statusText();
  draw();
}
function statusText() {
  const chosen = feeds.filter(selected),
    saved = chosen.filter((x) => x.saved).length;
  const el = $('#status');
  if (!chosen.length) {
    el.className = 'empty';
    el.textContent = 'No sources selected';
    return;
  }
  el.className = busy || saved ? '' : 'live';
  if (!busy && chosen.length === 1 && !chosen[0].rows.length) {
    el.textContent = 'Feed unavailable';
    return;
  }
  const missing = chosen.filter((f) => !f.rows.length).length;
  if (!busy && missing) {
    el.textContent =
      missing +
      ' unavailable · ' +
      (chosen.length - saved) +
      ' refreshed · ' +
      (saved - missing) +
      ' saved';
    return;
  }
  const stamp = new Date(Math.min(...chosen.map((x) => x.sampled ?? x.time)));
  el.textContent = busy
    ? 'Updating feeds…'
    : saved
      ? saved === chosen.length
        ? 'Saved data · ' + stamp.toLocaleDateString()
        : saved + ' saved · ' + (chosen.length - saved) + ' refreshed'
      : 'Updated ' + stamp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
// Reading the shared status never starts a paid request.
async function xRetryTime() {
  try {
    const response = await fetch('/api/x-status', { signal: AbortSignal.timeout(2500) });
    if (response.ok) return Date.parse((await response.json()).nextEligible);
  } catch {
    // The static preview and offline clients may not have a Worker.
  }
  return null;
}

let retryTimer;
function xUnavailableMessage() {
  const retryAt = feeds[xIndex].retryAt;
  if (!retryAt) return 'X trends are unavailable. You can still explore the other sources.';
  const remaining = retryAt - Date.now();
  if (remaining <= 0) return 'X trends are unavailable. Refresh the feeds to retry now.';
  retryTimer = setTimeout(draw, Math.min(remaining + 50, 2147483647));
  // Round up so the suggested minute is never inside the cooldown.
  const when = new Date(Math.ceil(retryAt / 60000) * 60000).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
  return 'X trends are unavailable. Refresh the feeds at ' + when + ' or later to retry.';
}

async function readX(time) {
  const response = await fetch('/x-trends', { signal: AbortSignal.timeout(8500) });
  if (!response.ok) throw Error();
  const sampled = Number(response.headers.get('X-Sample-Time'));
  if (!sampled) throw Error();
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const rows = Array.from(doc.querySelectorAll('a'), (a, i) => [
    a.textContent,
    'https://x.com/search?q=' + encodeURIComponent(a.textContent),
    i + 1,
  ]);
  if (!rows.length) throw Error();
  return { rows, time, sampled, saved: time - sampled >= 3 * 3600000 };
}
async function refresh() {
  if (busy) return;
  busy = true;
  $('#refresh').disabled = true;
  statusText();
  const time = Date.now(),
    day = new Date(time - 2 * 86400000).toISOString().slice(0, 10);
  const week = new Date(time - 7 * 86400000).toISOString().slice(0, 10);
  const urls = [
    'https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/' +
      day.replaceAll('-', '/'),
    'https://api.github.com/search/repositories?q=created:%3E' + week + '&sort=stars&per_page=100',
    'https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=100&numericFilters=created_at_i%3E' +
      (Math.floor(time / 1000) - 86400),
    'https://mastodon.social/api/v1/trends/links?limit=20',
    'https://dev.to/api/articles?top=1&per_page=100',
    'https://public.api.bsky.app/xrpc/app.bsky.feed.getFeed?feed=at%3A%2F%2Fdid%3Aplc%3Az72i7hdynmk6r22z27h6tvur%2Fapp.bsky.feed.generator%2Fwhats-hot&limit=100',
    'https://itunes.apple.com/us/rss/topfreeapplications/limit=100/json',
    '/x-trends',
  ];
  async function read(url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (!res.ok) throw Error();
    return res.json();
  }
  const prior = feeds;
  const nextFeeds = await Promise.all(
    urls.map(async (url, i) => {
      try {
        if (i === xIndex) return await readX(time);
        const data = await read(url);
        const rows = extract[i](data).filter(
          ([t, u, n]) =>
            typeof t === 'string' && t.trim() && /^https?:\/\//.test(u) && Number.isFinite(n),
        );
        if (rows.length < 5) throw Error();
        return { rows, time, day };
      } catch {
        if (i === xIndex) return { rows: [], time, saved: true, retryAt: await xRetryTime() };
        return { ...feeds[i], saved: true };
      }
    }),
  );
  await fontReady;
  feeds = nextFeeds;
  if (feeds.slice(0, xIndex).every((f) => !f.saved)) {
    previous = undefined;
    if (prior.slice(0, xIndex).every((f) => f.time > 0 && f.time === prior[0].time))
      previous = prior;
  } else previous = undefined;
  try {
    localStorage.setItem('vc-feeds-v3', JSON.stringify(feeds.slice(0, xIndex)));
  } catch {}
  layouts.clear();
  busy = false;
  $('#refresh').disabled = false;
  rank();
}
const ctx = document.createElement('canvas').getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motion = $('#motion');
function setMotion(paused) {
  cloud.classList.toggle('paused', paused);
  motion.title = paused ? 'Resume motion' : 'Pause motion';
  motion.setAttribute('aria-label', motion.title);
  motion.innerHTML = icon(paused ? 'play' : 'pause');
  if (paused)
    cloud
      .getAnimations({ subtree: true })
      .forEach((a) => a.finish && a.effect.getTiming().iterations !== Infinity && a.finish());
}
setMotion(reduced.matches);
reduced.onchange = () => setMotion(reduced.matches);
motion.onclick = () => setMotion(!cloud.classList.contains('paused'));
// Rotate a single normalized spiral for each word instead of recomputing
// trigonometric functions at every candidate position.
const steps = 4300,
  sx = new Float64Array(steps),
  sy = new Float64Array(steps);
for (let t = 0; t < steps; t++) {
  const r = Math.sqrt(t / steps) * 0.68;
  sx[t] = r * Math.cos(t * 2.4);
  sy[t] = r * Math.sin(t * 2.4);
}
const layouts = new Map(),
  measurements = new WeakMap();
function place(w, h, n) {
  const key = selection + ':' + w + ':' + h + ':' + n;
  const cached = layouts.get(key);
  if (cached?.words === words) return cached.result;
  let measured = measurements.get(words);
  if (!measured) {
    measured = words.slice(0, 120).map(({ name, score }, i) => {
      const weight = i < 8 ? 800 : i < 28 ? 700 : 600;
      ctx.font = weight + ' 100px Saira';
      const ratio = ctx.measureText(name).width / 100 - 0.045 * name.length + 0.06;
      const scale =
        0.15 + 0.85 * (0.64 * Math.pow(score / words[0].score, 1.35) + 0.36 * Math.exp(-i / 8));
      return { name, weight, ratio, scale, cos: Math.cos(i * 1.3), sin: Math.sin(i * 1.3) };
    });
    measurements.set(words, measured);
  }
  const base = measured.slice(0, n);
  let size = Math.sqrt((w * h * 0.58) / base.reduce((a, b) => a + b.ratio * b.scale * b.scale, 0));
  const result = [];
  for (let attempt = 0; attempt < 35; attempt++, size *= 0.93) {
    result.length = 0;
    for (const [index, b] of base.entries()) {
      const font = Math.min(
        (w * 0.86) / b.ratio,
        Math.max(Math.min(13, size * 0.24), size * b.scale),
      );
      const width = b.ratio * font + Math.min(10, font * 0.4) + font * 0.12,
        height = font * 1.08 + 2;
      const hw = width / 2,
        hh = height / 2;
      candidate: for (let t = 0; t < steps; t++) {
        const x = w * (0.5 + sx[t] * b.cos - sy[t] * b.sin);
        if (x < hw || x > w - hw) continue;
        const y = h * (0.5 + sx[t] * b.sin + sy[t] * b.cos);
        if (y < hh || y > h - hh) continue;
        for (let j = 0; j < result.length; j++) {
          const p = result[j];
          if (Math.abs(x - p.x) < hw + p.hw && Math.abs(y - p.y) < hh + p.hh) continue candidate;
        }
        result.push({ name: b.name, weight: b.weight, x, y, width, height, hw, hh, font });
        break;
      }
      if (result.length === index) break;
    }
    if (result.length === base.length) break;
  }
  if (layouts.size >= 32) layouts.delete(layouts.keys().next().value);
  layouts.set(key, { words, result });
  return result;
}
let lastDark;
function draw() {
  clearTimeout(retryTimer);
  const w = cloud.clientWidth,
    h = cloud.clientHeight,
    n = +range.value;
  if (!words.length) {
    layout = [];
    cloud.textContent = !selection
      ? 'Select one or more sources above to build your cloud.'
      : busy
        ? 'Loading posts…'
        : selection === 1 << xIndex
          ? xUnavailableMessage()
          : 'No posts available. Try refreshing the feeds.';
    $('output').textContent = '0 words';
    $('#less').disabled = $('#more').disabled = true;
    return;
  }
  if (cloud.firstChild?.nodeType === 3) cloud.replaceChildren();
  const dark = document.body.classList.contains('dark');
  const palette = dark
    ? ['#86a8ff', '#51dfc7', '#c6a2ff', '#ff937d', '#dae5ff', '#75c9ff']
    : ['#305bf2', '#009989', '#8650dc', '#f16a47', '#203966', '#3385cb'];
  const chosen = words;
  const placed = place(w, h, n);
  if (placed === layout && dark === lastDark) return;
  layout = placed;
  lastDark = dark;
  layout.forEach(
    (p, i) => (p.color = palette[[0, 2, 1, 4, 3, 0, 5, 1, 2, 4, 0, 3, 5, 4, 1, 2, 5][i % 17]]),
  );
  const animate = !cloud.classList.contains('paused');
  const origin = cloud.getBoundingClientRect();
  const old = new Map();
  for (const button of cloud.querySelectorAll('button')) {
    const box = button.getBoundingClientRect();
    old.set(button.textContent.toLowerCase(), {
      button,
      x: box.x + box.width / 2 - origin.x,
      y: box.y + box.height / 2 - origin.y,
      width: box.width,
    });
  }
  const next = layout.map((p, i) => {
    const key = p.name.toLowerCase(),
      prior = old.get(key);
    old.delete(key);
    const b = prior?.button || document.createElement('button');
    if (!prior) b.append(document.createElement('span'));
    const label = b.firstChild;
    if (label.textContent !== p.name) label.textContent = p.name;
    if (!prior) {
      const seed = Array.from(key).reduce((v, c) => (v * 31 + c.codePointAt(0)) >>> 0, 0);
      label.style.animationDuration = 6 + (seed % 51) / 10 + 's';
      label.style.animationDelay = -(seed % 89) / 10 + 's';
    }
    b.style.cssText = `left:${p.x - p.width / 2}px;top:${p.y - p.height / 2}px;width:${p.width}px;height:${p.height}px;font-size:${p.font}px;font-weight:${p.weight};color:${p.color}`;
    b.onclick = () => details(chosen[i]);
    if (animate) {
      if (prior) {
        const dx = prior.x - p.x,
          dy = prior.y - p.y,
          scale = prior.width / p.width;
        if (Math.hypot(dx, dy) > 0.5 || Math.abs(scale - 1) > 0.01) {
          b.move?.cancel();
          b.move = b.animate(
            [{ transform: `translate(${dx}px,${dy}px) scale(${scale})` }, { transform: 'none' }],
            { duration: 570, easing: 'cubic-bezier(.22,.8,.24,1)' },
          );
        }
      } else {
        b.animate(
          [
            { opacity: 0, transform: 'translateY(9px) scale(.84)' },
            { opacity: 1, transform: 'none' },
          ],
          {
            duration: 480,
            delay: Math.min(i * 7, 180),
            fill: 'backwards',
            easing: 'cubic-bezier(.2,.75,.25,1)',
          },
        );
      }
    }
    return b;
  });
  for (const { button } of old.values()) {
    button.remove();
    if (!animate) continue;
    const ghost = document.createElement('span');
    ghost.className = 'departing';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.cssText = button.style.cssText;
    ghost.textContent = button.textContent;
    cloud.append(ghost);
    ghost.animate([{ opacity: 0.75 }, { opacity: 0, transform: 'scale(.85)' }], 180).onfinish =
      () => ghost.remove();
  }
  next.forEach((button, i) => {
    if (cloud.children[i] !== button) cloud.insertBefore(button, cloud.children[i] || null);
  });
  $('output').textContent = layout.length + ' words';
  $('#less').disabled = n <= 10;
  $('#more').disabled = n >= +range.max;
}
function show(title) {
  const h = document.createElement('h2');
  h.textContent = title;
  $('article').replaceChildren(h);
  modal.showModal();
  modal.scrollTop = 0;
}
function details(item) {
  show(item.name);
  if (item.change) {
    const p = document.createElement('p');
    p.textContent = item.change;
    $('article').append(p);
  }
  for (const { title, url, count, i } of item.links) {
    const a = document.createElement('a'),
      s = document.createElement('small');
    if (!/^https?:\/\//.test(url)) continue;
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = title;
    const unit = [
      'views on ' + feeds[0].day,
      'stars',
      'points',
      'shares across two daily buckets',
      'reactions',
      'likes',
      null,
    ][i];
    const metric =
      i === xIndex
        ? 'Worldwide trend · Search on X'
        : unit
          ? count.toLocaleString() + ' ' + unit
          : 'US chart #' + (101 - count);
    s.textContent = platforms[i] + ' · ' + metric;
    a.append(s);
    $('article').append(a);
  }
}
$('#help').onclick = () => {
  show('How it works');
  $('article').insertAdjacentHTML(
    'beforeend',
    '<p>Toggle any combination of sources above the cloud. Larger words appear in more titles or draw more attention. Each item counts once per word. We use log₂(2 + engagement) for counts, and log₂(103 − rank) for the US free apps chart. X topics stay intact and use their order in the worldwide trends list. The site checks X at most once every three hours, shared across visitors. Each platform’s top word gets one point, then we add scores across platforms. Size also reflects rank.</p><p>After two successful updates, select a word to compare its rank with the previous snapshot saved in this browser. Rank changes reflect this sample, including ties and changes in the feed. Resolution changes how many top words fit in the cloud.</p>',
  );
  feeds.forEach((f, i) => {
    const p = document.createElement('p');
    p.textContent =
      platforms[i] +
      ' · ' +
      f.rows.length +
      ' ' +
      [
        'popular English articles by views' + (f.day ? ' on ' + f.day : ''),
        'new repositories from the last week by stars',
        'stories from the past 24 hours by points',
        'trending links on mastodon.social by shares',
        'top daily posts by reactions',
        'English posts from What’s Hot by likes',
        'free US apps by chart position',
        'worldwide topics in X trend order',
      ][i];
    const s = document.createElement('small');
    s.textContent = !f.rows.length
      ? busy
        ? 'Loading…'
        : 'No data available'
      : (f.saved ? 'Saved copy' : 'Fetched') +
        ' · ' +
        new Date(f.sampled ?? f.time).toLocaleString();
    p.append(s);
    $('article').append(p);
  });
};
$('#close').onclick = () => modal.close();
modal.onclick = (e) => {
  if (e.target === modal) modal.close();
};
$('#download').onclick = () => {
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = 2 * cloud.clientWidth;
  c.height = 2 * cloud.clientHeight;
  g.scale(2, 2);
  g.fillStyle = getComputedStyle(document.body).getPropertyValue('--surface');
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const p of layout) {
    g.font = p.weight + ' ' + p.font + 'px Saira';
    g.letterSpacing = -0.045 * p.font + 'px';
    g.fillStyle = p.color;
    g.fillText(p.name, p.x, p.y);
  }
  const a = document.createElement('a');
  a.href = c.toDataURL();
  a.download = 'Vogue Clouds - ' + platforms.filter(selected).join(' + ') + '.png';
  a.click();
};
$('#theme').onclick = () => {
  document.body.classList.toggle('dark');
  draw();
};
$('#refresh').onclick = refresh;
let pendingDraw;
range.oninput = () => {
  cancelAnimationFrame(pendingDraw);
  pendingDraw = requestAnimationFrame(draw);
};
$('#more').onclick = () => {
  range.stepUp();
  draw();
};
$('#less').onclick = () => {
  range.stepDown();
  draw();
};
// Start networking while the font loads. Measure once the real glyphs are ready.
const fontReady = document.fonts.load('700 100px Saira').catch(() => {});
fontReady.then(() => {
  measurements.delete(words);
  layouts.clear();
  rank();
  new ResizeObserver(() => {
    cancelAnimationFrame(pendingDraw);
    pendingDraw = requestAnimationFrame(draw);
  }).observe(cloud);
});
refresh();
