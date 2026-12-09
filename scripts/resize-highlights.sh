#!/bin/sh
# Turns a folder of photos into the frames of the zone 5 projector screen (Plan 4 spec 5.2, with
# Enrique's update of 2026-10-02): each photo is scaled to FIT inside 512 by 288 (16:9) and padded
# with the screen's dark color, never cropped (they are group photos), and saved as JPEG quality
# 80 in public/highlights/01.jpg, 02.jpg, ... The screen draws them with nearest-pixel filtering,
# so the low resolution shows as pixels on purpose. Order: by name, a copy suffix " (2)" counted
# as a number after the plain name (Image.jpeg, Image (1).jpeg, ..., Image (10).jpeg). Uses sips,
# which ships with macOS. Then put the printed names in config.projector.frames.
#   sh scripts/resize-highlights.sh <folder with the photos> [out folder, default public/highlights]
set -eu

SRC=${1:?"usage: sh scripts/resize-highlights.sh <folder with the photos> [out folder]"}
OUT=${2:-public/highlights}
WIDTH=512
HEIGHT=288
QUALITY=80
# The screen's card color (config.zoneModels['logo-field'].colors.card) without the #.
PAD=04141F
TAB=$(printf '\t')

mkdir -p "$OUT"
list=$(mktemp)
trap 'rm -f "$list"' EXIT
for file in "$SRC"/*; do
  case $(printf '%s' "$file" | tr '[:upper:]' '[:lower:]') in
    *.jpg | *.jpeg | *.png | *.heic | *.webp | *.tif | *.tiff) ;;
    *) continue ;;
  esac
  base=$(basename "$file")
  stem=${base%.*}
  copy=0
  case $stem in
    *" ("*")")
      number=${stem##* (}
      number=${number%)}
      case $number in
        '' | *[!0-9]*) ;;
        *) copy=$number; stem=${stem% (*} ;;
      esac
      ;;
  esac
  printf '%s\t%s\t%s\n' "$stem" "$copy" "$file" >> "$list"
done

if [ ! -s "$list" ]; then
  echo "No photos in $SRC (jpg, jpeg, png, heic, webp, tif)." >&2
  exit 1
fi

count=0
names=""
sort -t "$TAB" -k1,1 -k2,2n "$list" | while IFS="$TAB" read -r _ _ file; do
  count=$((count + 1))
  name=$(printf '%02d.jpg' "$count")
  w=$(sips -g pixelWidth "$file" | awk '/pixelWidth/ { print $2 }')
  h=$(sips -g pixelHeight "$file" | awk '/pixelHeight/ { print $2 }')
  # Wider than 16:9: match the width, else the height; the other side then fits inside the frame.
  if [ $((w * HEIGHT)) -ge $((h * WIDTH)) ]; then
    sips -s format jpeg -s formatOptions "$QUALITY" --resampleWidth "$WIDTH" "$file" --out "$OUT/$name" > /dev/null
  else
    sips -s format jpeg -s formatOptions "$QUALITY" --resampleHeight "$HEIGHT" "$file" --out "$OUT/$name" > /dev/null
  fi
  sips -s format jpeg -s formatOptions "$QUALITY" --padToHeightWidth "$HEIGHT" "$WIDTH" --padColor "$PAD" "$OUT/$name" --out "$OUT/$name" > /dev/null 2>&1
  echo "$file -> $OUT/$name ($(($(wc -c < "$OUT/$name") / 1024)) KB)"
  names="$names'$name', "
  echo "$names" > "$list.names"
done
echo "config.projector.frames: [$(sed 's/, $//' "$list.names")]"
rm -f "$list.names"
