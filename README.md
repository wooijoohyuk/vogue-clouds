# Vogue Clouds

**Website** · [vogueclouds.com](https://vogueclouds.com/)

**Created by [WJH (@wooijoohyuk)](https://github.com/wooijoohyuk). Vibe-coded with ChatGPT and OpenAI Codex.**

Vogue Clouds is a one-page experiment in comparing what different online communities are talking about. Pick a combination of sources, adjust the cloud from 10 to 120 words, and click a word to see the posts, articles, or projects behind it.

![Vogue Clouds showing 50 words from GitHub and DEV Community](docs/preview.png)

Try the view above by selecting just GitHub and DEV Community and setting the slider to 50. Add Bluesky to see which words gain prominence. The results change as the feeds update.

## How I built it

I came up with the idea, chose the sources, and directed the design and interactions through prompts and feedback. For example, I wanted to change the number of visible words without leaving the page and combine individual sources in one cloud. I also asked for smoother motion and transparent word backgrounds so neighboring words would stay visible.

ChatGPT and Codex wrote the implementation, created the SVG logo, and helped test and optimize the layout. I use “vibe-coded” to describe that process. This repository starts with the working prototype after those iterations.

## Run locally

With Git and Python 3 installed, run these commands.

```sh
git clone https://github.com/wooijoohyuk/vogue-clouds.git
cd vogue-clouds
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). The app uses plain HTML, CSS, and JavaScript. This static preview supports the seven direct feeds. X requires the production Worker. The first load needs an internet connection.

## What the cloud measures

| Source | Sample | Signal |
| --- | --- | --- |
| Wikipedia | Popular English articles from two days ago | Page views |
| GitHub | Recently created public repositories | Stars |
| Hacker News via Algolia | Stories from the last 24 hours | Points |
| Mastodon | Trending links on mastodon.social | Shares across two daily buckets |
| DEV Community | Top daily posts | Reactions |
| Bluesky | English posts from What’s Hot | Likes |
| App Store | Free US apps | Chart position |
| X | Worldwide trends | Topic order |

X topics stay intact and are weighted by position, from 1 down to 0.02. For the other sources, each word counts once per item. The app weights counts by `log2(2 + count)` and chart entries by `log2(103 - rank)`. Each source’s highest word score is scaled to 1 before the selected sources are added together. Font size reflects score and rank.

The sources cover different time periods and audiences. A large word means it ranked highly in this sample. It does not establish that interest is growing across the internet. After two successful refreshes, selecting a word shows its rank change against the previous sample.

## Data and privacy

The browser requests seven feeds directly on load and refresh. Toggles control which feeds contribute to the cloud. Providers receive those requests and may apply rate limits or change their endpoints. The app stores recent results in local storage under `vc-feeds-v3` for comparison and fallback. Clear site data to remove them. No feed archives or analytics are bundled. Public posts may contain sensitive language.

## X usage limits

The production Worker serves X topics to the page. Only the first visit or refresh after three hours can make a new worldwide request. The site makes no scheduled requests when idle. A single SQLite-backed Cloudflare Durable Object reserves each attempt before contacting X, including failed attempts. The ceiling is 240 attempts per rolling 30 days. Billing, authorization, and rate-limit errors pause calls for 24 hours. Results expire after six hours and stay out of browser local storage.

Keep `X_BEARER_TOKEN` in Worker secrets. Set `X_DISABLED=1` on the Worker to stop the integration. Keep the same namespace and object name across deployments to preserve the budget. Other deployments or applications using the same credentials have independent usage. Review [X pricing](https://docs.x.com/x-api/getting-started/pricing) and configure an account spending limit. Run `node --test x-trends.test.mjs` with Node 22+ to test without a token.

## License and credit

The original code, documentation, and logo are available under the [MIT License](LICENSE) to the extent I hold rights in them. Please keep the copyright and permission notice in copies or substantial portions. A visible link back to this project is appreciated and optional.

The bundled [Saira](https://github.com/Omnibus-Type/Saira) font is distributed under the [SIL Open Font License 1.1](SAIRA-LICENSE). Third-party posts, titles, data, and service marks remain subject to their respective owners’ rights and terms. The MIT license does not grant rights to those materials.
