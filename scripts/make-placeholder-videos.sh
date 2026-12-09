#!/bin/sh
# Builds 5 short placeholder clips (a running test pattern with a tone) so the
# game works before the team videos arrive. Needs ffmpeg.
set -e
mkdir -p public/videos
for i in 1 2 3 4 5; do
  ffmpeg -y -loglevel error \
    -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=8" \
    -f lavfi -i "sine=frequency=$((300 + i * 80)):duration=8" \
    -vf "hue=h=$((i * 60))" \
    -c:v libx264 -pix_fmt yuv420p -preset veryfast -crf 30 \
    -c:a aac -b:a 96k -shortest -movflags +faststart \
    "public/videos/team-$i.mp4"
  echo "public/videos/team-$i.mp4"
done
