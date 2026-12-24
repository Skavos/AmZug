#!/bin/sh
# Needs clang and wasm-ld. The result is committed, so nobody has to run this to build the app.
cd "$(dirname "$0")"
clang --target=wasm32 -O3 -ffast-math -msimd128 -nostdlib -Wl,--no-entry -Wl,--export-dynamic -Wl,-z,stack-size=65536 -Wl,--initial-memory=8388608 -o ../src/core/net.wasm net.c && ls -l ../src/core/net.wasm
