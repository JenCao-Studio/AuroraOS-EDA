param(
  [string]$SessionId  # from: lceda-pro session list,
  [string]$JsExpr,
  [string]$OutPath
)

$scratch = $env:TEMP
$tmpJs1 = Join-Path $scratch "_exp_prep.js"
$js1 = @"
const f = await ($JsExpr);
if (!f) { globalThis.__expBuf = null; return null; }
const buf = new Uint8Array(await f.arrayBuffer());
globalThis.__expBuf = buf;
return { name: f.name || '', size: buf.length, type: f.type || '' };
"@
Set-Content -Path $tmpJs1 -Value $js1 -Encoding UTF8

$raw1 = & "D:/lceda-pro/lceda-pro.exe" invoke --session $SessionId --timeout 180000 --code-file $tmpJs1 | Out-String
$line1 = ($raw1 -split "`r?`n" | Where-Object { $_.Trim().StartsWith("{") } | Select-Object -Last 1)
if (-not $line1) { Write-Output "FAILED PREP $OutPath : $raw1"; exit 1 }
$obj1 = $line1 | ConvertFrom-Json
if (-not $obj1.ok -or -not $obj1.value) {
  Write-Output "FAILED PREP $OutPath : $($line1.Substring(0, [Math]::Min(400, $line1.Length)))"
  exit 1
}

$total = [int]$obj1.value.size
$chunkBytes = 3 * 1024 * 1024
$fs = [System.IO.File]::Create($OutPath)
try {
  for ($off = 0; $off -lt $total; $off += $chunkBytes) {
    $end = [Math]::Min($total, $off + $chunkBytes)
    $tmpJs2 = Join-Path $scratch "_exp_chunk.js"
    $js2 = @"
const sub = globalThis.__expBuf.subarray($off, $end);
let bin = '';
const C = 32768;
for (let i = 0; i < sub.length; i += C) {
  bin += String.fromCharCode.apply(null, sub.subarray(i, i + C));
}
return btoa(bin);
"@
    Set-Content -Path $tmpJs2 -Value $js2 -Encoding UTF8
    $raw2 = & "D:/lceda-pro/lceda-pro.exe" invoke --session $SessionId --timeout 60000 --code-file $tmpJs2 | Out-String
    $line2 = ($raw2 -split "`r?`n" | Where-Object { $_.Trim().StartsWith("{") } | Select-Object -Last 1)
    $obj2 = $line2 | ConvertFrom-Json
    if (-not $obj2.ok) { throw "Chunk $off failed: $line2" }
    $bytes = [Convert]::FromBase64String($obj2.value)
    $fs.Write($bytes, 0, $bytes.Length)
  }
} finally {
  $fs.Close()
}
# Free memory
& "D:/lceda-pro/lceda-pro.exe" invoke --session $SessionId --code "globalThis.__expBuf = null; return true;" | Out-Null
Write-Output "OK CHUNKED $OutPath ($total bytes, orig=$($obj1.value.name))"
