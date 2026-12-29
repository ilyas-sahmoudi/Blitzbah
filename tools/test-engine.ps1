# Compile et lance les tests du moteur C++ en natif (MinGW de Qt), sans WebAssembly.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$env:Path = "C:\Qt\Tools\mingw1310_64\bin;$env:Path"
$out = Join-Path $env:TEMP 'shmd-engine-tests.exe'
Push-Location "$root\engine"
try {
  g++ -std=c++17 -O2 -DNDEBUG -I. Board.cpp ChessEngine.cpp tests\levels_test.cpp -o $out
  if ($LASTEXITCODE -ne 0) { throw 'compilation ratée' }
} finally { Pop-Location }
& $out
exit $LASTEXITCODE
