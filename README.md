# Commander Swipe

Tinder for Magic: The Gathering commanders. Swipe right on cards you'd play, left on ones you wouldn't, and it suggests commanders using EDHREC deck statistics.

- Cards come from [Scryfall](https://scryfall.com); commander data from [EDHREC](https://edhrec.com).
- After 8 right swipes it only deals high-synergy cards from your current top 5 commanders, to narrow things down faster.
- Swipes are saved in your browser's local storage.

## Run

Open `index.html` in any browser. It's one self-contained file; it only needs an internet connection.

## Note

EDHREC has no official API; this reads the JSON feed their site uses, which may change without notice.
