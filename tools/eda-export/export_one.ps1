param(
  [string]$SessionId  # from: lceda-pro session list,
  [string]$JsExpr,
  [string]$OutPath,
  [switch]$FixUtf16Csv
)

$scratch = $env:TEMP
$tmpJs = Join-Path $scratch "_exp_tmp.js"
$js = @"
async function fileToB64(f) {
  if (!f) return null;
  const buf = new Uint8Array(await f.arrayBuffer());
  let bin = '';
  const CHUNK = 32768;
  for (let i = 0; i < buf.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, buf.subarray(i, i + CHUNK));
  }
  return { name: f.name || '', size: buf.length, type: f.type || '', b64: btoa(bin) };
}
const f = await ($JsExpr);
return await fileToB64(f);
"@
Set-Content -Path $tmpJs -Value $js -Encoding UTF8

$raw = & "D:/lceda-pro/lceda-pro.exe" invoke --session $SessionId --timeout 60000 --code-file $tmpJs | Out-String
$jsonLine = ($raw -split "`r?`n" | Where-Object { $_.Trim().StartsWith("{") } | Select-Object -Last 1)
if (-not $jsonLine) {
  Write-Error "No JSON output for $OutPath : $raw"
  exit 1
}
$obj = $jsonLine | ConvertFrom-Json
if (-not $obj.ok -or -not $obj.value -or -not $obj.value.b64) {
  Write-Output "FAILED $OutPath : $($jsonLine.Substring(0, [Math]::Min(400, $jsonLine.Length)))"
  exit 1
}
$bytes = [Convert]::FromBase64String($obj.value.b64)
if ($FixUtf16Csv -and $bytes.Length -ge 2 -and $bytes[0] -eq 0xFF -and $bytes[1] -eq 0xFE) {
  $text = [System.Text.Encoding]::Unicode.GetString($bytes, 2, $bytes.Length - 2)
  # Convert tab-separated to comma-separated CSV safely if tabs are present
  $utf8Bom = New-Object System.Text.UTF8Encoding($true)
  [System.IO.File]::WriteAllText($OutPath, $text, $utf8Bom)
  Write-Output "OK (UTF16->UTF8) $OutPath ($((Get-Item $OutPath).Length) bytes, orig=$($obj.value.name))"
} else {
  [System.IO.File]::WriteAllBytes($OutPath, $bytes)
  Write-Output "OK $OutPath ($($bytes.Length) bytes, orig=$($obj.value.name))"
}
