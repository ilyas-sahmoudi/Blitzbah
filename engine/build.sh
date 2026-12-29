#!/bin/sh
# Compile le moteur C++ en WebAssembly (clang + wasi-libc + libc++ pour wasm32).
# Ubuntu : apt install clang lld wasi-libc libc++-18-dev-wasm32 libc++abi-18-dev-wasm32 libclang-rt-18-dev-wasm32
set -e
cd "$(dirname "$0")"
clang++ --target=wasm32-wasi --sysroot=/usr -std=c++17 -O3 -fno-exceptions -DNDEBUG \
  -mexec-model=reactor -Wl,--no-entry -Wl,-z,stack-size=1048576 -Wl,--strip-all \
  Board.cpp ChessEngine.cpp wasm_api.cpp -lc++abi -o ../web/public/engine.wasm
ls -l ../web/public/engine.wasm
