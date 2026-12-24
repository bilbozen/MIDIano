# Serves this folder to the browser of this computer only, until the window is closed.
# Started by start-windows.bat

$port = 8123
$url = "http://localhost:$port/"
$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
$types = @{
	".html" = "text/html; charset=utf-8"
	".js" = "text/javascript; charset=utf-8"
	".css" = "text/css; charset=utf-8"
	".json" = "application/json"
	".webmanifest" = "application/manifest+json"
	".svg" = "image/svg+xml"
	".png" = "image/png"
	".wav" = "audio/wav"
	".woff" = "font/woff"
	".woff2" = "font/woff2"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try {
	$listener.Start()
} catch {
	Write-Host "Port $port is already in use. Midiano is probably running in another window."
	Start-Process $url
	Start-Sleep -Seconds 5
	exit
}

Write-Host "Midiano is running at $url"
Write-Host "Keep this window open while you play. Close it to stop."
Start-Process $url

while ($listener.IsListening) {
	$context = $listener.GetContext()
	$response = $context.Response
	try {
		$path = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
		if ($path -eq "") { $path = "index.html" }
		$file = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $path))
		if ($file.StartsWith($root) -and [IO.File]::Exists($file)) {
			$type = $types[[IO.Path]::GetExtension($file).ToLower()]
			if (-not $type) { $type = "application/octet-stream" }
			$bytes = [IO.File]::ReadAllBytes($file)
			$response.ContentType = $type
			$response.Headers.Add("Cache-Control", "no-cache")
			$response.ContentLength64 = $bytes.Length
			$response.OutputStream.Write($bytes, 0, $bytes.Length)
		} else {
			$response.StatusCode = 404
		}
	} catch {
		# The browser cancelled the request
	} finally {
		try { $response.Close() } catch {}
	}
}
