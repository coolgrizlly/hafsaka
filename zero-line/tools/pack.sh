#!/bin/sh
# raw builder output -> game files. Usage: pack.sh <work dir> <dir with node_modules>
W=$1; cd "$2"; O=$(dirname "$0"); M=${3:-../models}
node squeeze.mjs $W/glared_raw.glb $M/glared_hi.glb "skin=14000,coat=13000,shirt=3500,cloth=4500,boot=3000,lamp=376" &
node squeeze.mjs $W/glared_raw.glb $M/glared_lo.glb "skin=5000,coat=5500,shirt=1300,cloth=1800,boot=900,lamp=200" &
node squeeze.mjs $W/lamplighter_raw.glb $M/lamplighter_hi.glb "skin=30000,coat=22000,cloth=6000,boot=7000" &
node squeeze.mjs $W/lamplighter_raw.glb $M/lamplighter_lo.glb "skin=11000,coat=9000,cloth=2000,boot=2500,metal=5000,hair=16000" &
wait
