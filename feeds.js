const platforms = [
  'Wikipedia',
  'GitHub',
  'Hacker News',
  'Mastodon',
  'DEV Community',
  'Bluesky',
  'App Store',
  'X',
];
const extract = [
  (d) =>
    d.items[0].articles
      .filter(
        (x) =>
          !x.article.includes(':') &&
          !/^(Main_Page|\.|Deaths_in_|List_of_|Portal_)/.test(x.article),
      )
      .slice(0, 180)
      .map((x) => [
        x.article.replaceAll('_', ' '),
        'https://en.wikipedia.org/wiki/' + encodeURIComponent(x.article),
        x.views,
      ]),
  (d) =>
    d.items.map((x) => [
      x.name + ' — ' + (x.description || '').replace(/https?:\/\/\S+/g, ''),
      x.html_url,
      x.stargazers_count,
    ]),
  (d) =>
    d.hits.map((x) => [x.title, 'https://news.ycombinator.com/item?id=' + x.objectID, x.points]),
  (d) =>
    d.map((x) => [x.title, x.url, x.history.slice(0, 2).reduce((a, b) => a + Number(b.uses), 0)]),
  (d) => d.map((x) => [x.title, x.url, x.public_reactions_count]),
  (d) =>
    d.feed
      .map((x) => x.post)
      .filter(
        (p) =>
          p.record?.langs?.includes('en') &&
          !p.labels?.some((l) => ['porn', 'sexual', 'graphic-media', 'nudity'].includes(l.val)),
      )
      .map((p) => [
        p.record.text
          .replace(/https?:\/\/\S+|@[\w.-]+|\b[\w.-]+\.(?:com|org|net|app|co|io)\b\S*/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
        'https://bsky.app/profile/' + p.author.did + '/post/' + p.uri.split('/').pop(),
        p.likeCount,
      ]),
  (d) => d.feed.entry.map((x, i) => [x['im:name'].label, x.id.label, 100 - i]),
];
if (typeof module !== 'undefined') module.exports = extract;
