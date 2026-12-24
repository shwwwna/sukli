# Sukli

A one-minute browser game. You run a sari-sari store: tap bills and coins to hand back the right change before the minute is up. You can see what else each customer has, so you know what to ask for. Miss one, or give exact change when there was a better way, and the clock stops to show the best answer and why. Your misses are listed again at the end. What customers pay goes into your drawer right away, but it is limited, so sometimes you have to ask, "Meron ka bang singkwenta?"

Play it at https://sukli.bysnstudio.com

The daily round gives everyone the same customers, new at midnight in the Philippines, one try a day, with a result to share.

No timer mode has the same customers and scoring without the clock. It runs until you close the store, and doesn't count toward your best.

Every round ends with a picture made for Instagram stories. On a phone, Share story opens the share menu, where you pick Instagram. It also copies the game's link, to paste into a link sticker, because the address in the picture can't be tapped. In browsers without that menu the picture is shown to save by hand, and on a computer it downloads.

## Run it on your computer

There is nothing to build. Serve the `public` folder and open the address it prints:

```
npx serve public
```

## Put changes live

Push to `main`. Cloudflare Workers Builds picks it up and deploys it with `wrangler.toml`.

## What is where

| Path | What it is |
| --- | --- |
| `public/game.js` | The whole game: customers, the drawer, asking, scoring, sound |
| `public/style.css` | The look, light and dark |
| `public/*.webp` | Bills and coins, drawn by `art/money.py` |
| `art/` | Scripts that draw the money, the icons and the link preview |
| `test/` | Checks that play the game in a real browser |

## Change how hard it is

All of these are in `public/game.js`:

- `FLOAT`: what is in the drawer when the store opens
- `order()`: how big the totals are and what customers pay with
- `pockets()`: what else customers have
- `hard()`: what counts as too easy to ask
- `LEN`: how many seconds a round lasts
- `RANK`: the titles at the end, and what you need to earn for each

Changing any of these also changes that day's daily round for people who haven't played it yet.

Then run `node test/balance.js`. Four simulated players, from first-timer to expert, play 60 rounds each, and it prints how far they got. Add `60 daily` to try the daily rounds instead.

## Checks

```
node test/rules.js      every rule of the game
node test/layout.js     seven screen sizes, light and dark
node test/balance.js    how hard it is
```

They need Node and Playwright with Chromium (`npm install playwright && npx playwright install chromium`).

To redraw the money, run `python3 art/money.py` (needs numpy, scipy and Pillow). For the icons and link preview, run `node art/share.js`.

## The money is made up on purpose

The bills and coins are original drawings from a pretend store, and each one says "Laro lang". Philippine rules limit copies of peso bills and coins, so keep them clearly fictional: no portraits, seals, signatures or government names.

The font is Hanken Grotesk, under the SIL Open Font License (`public/hanken-license.txt`).
