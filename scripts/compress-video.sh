#!/bin/sh
# Compresses a team video to the brief: 1080p H.264, AAC audio, about 1.7 Mbps,
# so a 60 s clip lands near 13 MB. Usage: sh scripts/compress-video.sh <input file> <team-N>
set -e
if [ "$#" -ne 2 ]; then
  echo "Usage: sh scripts/compress-video.sh <input file> <team-N>" >&2
  exit 1
fi
out="public/videos/$2.mp4"
ffmpeg -y -loglevel error -i "$1" \
  -vf "scale=-2:1080" \
  -c:v libx264 -preset slow -b:v 1600k -maxrate 2000k -bufsize 4000k -pix_fmt yuv420p \
  -c:a aac -b:a 128k -ac 2 -movflags +faststart \
  "$out"
ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 "$out"
