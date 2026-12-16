# Local preview server for this site. No installs needed (uses .NET HttpListener).
# Usage:  powershell -ExecutionPolicy Bypass -File serve.ps1 [-Port 8080] [-NoBrowser]
param(
  [int]$Port = 8080,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path $PSScriptRoot).Path

$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.htm' = 'text/html; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'; '.gif' = 'image/gif'; '.ico' = 'image/x-icon'; '.avif' = 'image/avif'
  '.pdf'  = 'application/pdf'; '.woff2' = 'font/woff2'; '.woff' = 'font/woff'
  '.mp4'  = 'video/mp4'; '.webm' = 'video/webm'; '.glb' = 'model/gltf-binary'
  '.txt'  = 'text/plain; charset=utf-8'; '.xml' = 'application/xml'; '.md' = 'text/plain; charset=utf-8'
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)
try { $listener.Start() } catch {
  Write-Host "Could not start on port $Port. Try another: serve.ps1 -Port 8090" -ForegroundColor Red
  exit 1
}

Write-Host "Serving $root"
Write-Host "Open $prefix   (Ctrl+C to stop)" -ForegroundColor Green
if (-not $NoBrowser) { Start-Process $prefix }

try {
  while ($listener.IsListening) {
    $task = $listener.GetContextAsync()
    while (-not $task.AsyncWaitHandle.WaitOne(250)) { }
    $ctx = $task.Result
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
      $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
      # Only serve files inside this folder (blocks ../ tricks and look-alike sibling folders).
      $inside = $path -eq $root -or $path.StartsWith($root.TrimEnd([char]92) + [char]92, [StringComparison]::OrdinalIgnoreCase)
      if (-not $inside) { $res.StatusCode = 403; continue }
      if (Test-Path -LiteralPath $path -PathType Container) { $path = Join-Path $path 'index.html' }
      if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        $res.StatusCode = 404
        $notFound = Join-Path $root '404.html'
        if (Test-Path -LiteralPath $notFound) { $path = $notFound } else { continue }
      }
      $ext = [IO.Path]::GetExtension($path).ToLowerInvariant()
      $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
      $res.Headers['Cache-Control'] = 'no-store'
      $bytes = [IO.File]::ReadAllBytes($path)
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      Write-Host ("{0} {1}" -f $res.StatusCode, $ctx.Request.Url.AbsolutePath)
    } catch {
      $res.StatusCode = 500
    } finally {
      $res.OutputStream.Close()
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
