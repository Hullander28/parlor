#!/usr/bin/env bash
# Recompress Paragon Parlor JPEG art in place for phone and offline loads.
# Safe to re-run: jpegoptim --max=78 leaves files already at or below quality 78.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
QUALITY="${JPEG_QUALITY:-78}"

if ! command -v jpegoptim >/dev/null 2>&1; then
  echo "jpegoptim is required. Install it with: sudo apt-get install jpegoptim" >&2
  exit 1
fi

mapfile -t FILES < <(find "$ROOT/public/assets" "$ROOT/public" -maxdepth 1 -type f \( -iname '*.jpg' -o -iname '*.jpeg' \) | sort)

if [[ ${#FILES[@]} -eq 0 ]]; then
  echo "No JPEG files found under public/" >&2
  exit 1
fi

before=0
for f in "${FILES[@]}"; do
  before=$((before + $(stat -c%s "$f")))
done

echo "Optimizing ${#FILES[@]} JPEGs at max quality ${QUALITY}..."
jpegoptim --max="$QUALITY" --strip-all --all-progressive --quiet "${FILES[@]}"

after=0
for f in "${FILES[@]}"; do
  after=$((after + $(stat -c%s "$f")))
done

python3 - "$before" "$after" <<'PY'
import sys
before = int(sys.argv[1])
after = int(sys.argv[2])
saved = before - after
pct = (saved / before * 100) if before else 0
print(f"Before: {before:,} bytes ({before/1024/1024:.2f} MB)")
print(f"After:  {after:,} bytes ({after/1024/1024:.2f} MB)")
print(f"Saved:  {saved:,} bytes ({pct:.1f}%)")
PY
