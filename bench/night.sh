#!/usr/bin/env bash
# Collects for several hours in a row: use this hour's allowance, save to the branch "benchmarks", sleep until it is refilled, again.
# bash bench/night.sh <data folder> <hours>. Saves after every hour and also when it is stopped.
set -u; data=$1; hours=${2:-1}; bad=0
save() { ( cd "$data" && find . -name '*.tmp' -delete; git add -A; git diff --cached --quiet && exit 0
  git -c user.name=benchmarks -c user.email=benchmarks@users.noreply.github.com commit -qm "Kills $(date -u +%FT%H:%MZ)"
  for i in 1 2 3; do git -c http.extraheader="Authorization: basic $(printf 'x-access-token:%s' "${TOKEN:-}" | base64 -w0)" push -q origin HEAD:benchmarks && exit 0; sleep $((i * 10)); done; exit 1 ); }
trap 'save; exit 143' TERM INT
for ((h = 1; h <= hours; h++)); do
  node bench/harvest.mjs --out "$data" --minutes 50 || bad=$((bad + 1))
  node bench/names.mjs --out "$data" || echo 'Item names failed, trying again after the next hour'
  node bench/cheese.mjs --out "$data" --minutes 25 || echo 'The check for bugged kills failed, trying again after the next hour'
  save || echo 'Saving failed, trying again after the next hour'
  [ $bad -ge 3 ] && exit 1
  read -r why pause < "$data/../next" 2>/dev/null || { why=stop; pause=600; }
  [ "$why" = done ] && exit 0
  [ $h -lt $hours ] && { echo "Hour $h of $hours done, waiting $pause s"; sleep "$pause" & wait $!; }
done
[ $bad -gt 0 ] && exit 1; exit 0
