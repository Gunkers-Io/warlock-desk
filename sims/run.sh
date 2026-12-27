#!/usr/bin/env bash
# Plays perfect fights for every damage spec with WoWSims Forever (MIT, github.com/wowsims/forever).
# bash sims/run.sh <its folder> <folder for the fights>
set -euo pipefail; here=$(cd "$(dirname "$0")" && pwd); ws=$1; mkdir -p "$2"; export RAIDGHOST_OUT=$(cd "$2" && pwd); cd "$ws"
cp "$here/raidghost.go.txt" sim/core/raidghost.go; cp "$here/raidghost_test.go.txt" cmd/wowsimcli/cmd/raidghost_test.go
python3 - <<'P'
p='sim/core/test_generators.go'; s=open(p).read(); a='func FullCharacterTestSuiteGenerator(configs []CharacterSuiteConfig) []TestGenerator {\n'
assert s.count(a)==1; open(p,'w').write(s.replace(a, a+'\tif RaidGhostOut != "" {\n\t\traidGhostSuite(configs)\n\t\tos.Exit(3)\n\t}\n').replace('import (\n','import (\n\t"os"\n',1))
P
gofmt -l sim/core/raidghost.go; make sim/core/proto/api.pb.go
go vet --tags=with_db ./sim/core 2>&1 | grep raidghost && exit 1
one() { go test --tags=with_db -count=1 -run "^$2\$" -v "$1" 2>&1 | grep -E "RAIDGHOST|panic|^#|\.go:|FAIL.*build" | grep -v " try " | head -60 || true; }
go test --tags=with_db -count=1 -run '^TestRaidGhost$' -v ./cmd/wowsimcli/cmd 2>&1 | grep -E "RAIDGHOST|panic|^#|\.go:|FAIL" | grep -v " try " | head -60 || true
one ./sim/druid/feralcat TestFeralCat; one ./sim/rogue TestRogue; one ./sim/warrior/dps TestDpsWarrior; one ./sim/paladin/retribution TestRetribution
for t in TestArcane TestFFB TestFire TestFrost; do one ./sim/mage $t; done
for t in TestDemonologyFireBrand TestDemonologyShadowBrand TestDestruction TestAfflictionWrack; do one ./sim/warlock $t; done
ls "$RAIDGHOST_OUT"
