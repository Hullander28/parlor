# Paragon Parlor

A mobile-first portrait tattoo-craft arcade and studio tycoon. Walk-ins sit in the teal chair, you stamp flash, pull linework, pack color, wipe the piece, and grow the shop.

## Play

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Career progress, flash unlocks, studio upgrades, and Weekend Rush high scores persist in `localStorage`.

The web build registers a service worker so a previous visit can be replayed offline. Native Capacitor builds already ship every asset on device.

## Assets

JPEG flash, client, and lobby art can be recompressed in place (quality 78, metadata stripped):

```bash
npm run optimize-assets
```

`jpegoptim` is required. Re-running the script is safe: files already at or below quality 78 are left alone.
