# Commander Swipe

**Play it now: https://thorwinters.github.io/commander-swipe/**

Tinder for Magic: The Gathering commanders. Swipe right on cards you'd play, left on ones you wouldn't, and it suggests commanders using EDHREC deck statistics.

- Cards come from [Scryfall](https://scryfall.com); commander data from [EDHREC](https://edhrec.com).
- After 8 right swipes it only deals high-synergy cards from your current top 5 commanders, to narrow things down faster.
- Swipes are saved in your browser's local storage.

## Run

1. Download the project: **Code → Download ZIP**.
2. Extract the zip. Opening `index.html` from inside the zip without extracting will not work.
3. Open `index.html` in any browser.

Keep `index.html`, `style.css` and `app.js` in the same folder. Nothing to install; it only needs an internet connection.

## Note

EDHREC has no official API; this reads the JSON feed their site uses, which may change without notice.
