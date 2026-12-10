$port=8089
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'app'))
$prefix=$root.TrimEnd([IO.Path]::DirectorySeparatorChar)+[IO.Path]::DirectorySeparatorChar
$mime=@{'.html'='text/html; charset=utf-8';'.js'='text/javascript';'.css'='text/css';'.svg'='image/svg+xml';'.json'='application/json';'.png'='image/png';'.ico'='image/x-icon';'.woff2'='font/woff2'}
$l=New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$port/")
try{$l.Start()}catch{Write-Host "Cannot start POS. Close the previous POS window.";exit 1}
Write-Host "LoungeLink POS: http://localhost:$port/ (keep this window open)"
if($env:LOUNGELINK_NO_BROWSER -ne '1'){Start-Process "http://localhost:$port/"}
try{while($l.IsListening){
 $c=$l.GetContext()
 try{
 if($c.Request.HttpMethod -notin @('GET','HEAD')){$c.Response.StatusCode=405;continue}
 $p=$c.Request.Url.LocalPath
 if($p -eq '/'){$p='/index.html'}
 $f=[IO.Path]::GetFullPath((Join-Path $root ($p.TrimStart('/') -replace '/', '\')))
 if(-not $f.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)){$c.Response.StatusCode=403;continue}
 if(-not (Test-Path -LiteralPath $f -PathType Leaf)){$c.Response.StatusCode=404;continue}
 $b=[IO.File]::ReadAllBytes($f);$ext=[IO.Path]::GetExtension($f).ToLowerInvariant()
 $c.Response.ContentType=$(if($mime.ContainsKey($ext)){$mime[$ext]}else{'application/octet-stream'})
 $c.Response.Headers['Cache-Control']='no-cache';$c.Response.Headers['X-Content-Type-Options']='nosniff'
 $c.Response.ContentLength64=$b.Length
 if($c.Request.HttpMethod -eq 'GET'){$c.Response.OutputStream.Write($b,0,$b.Length)}
 }catch{try{$c.Response.StatusCode=500}catch{}}finally{$c.Response.Close()}
}}finally{$l.Close()}
