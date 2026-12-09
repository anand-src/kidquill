 \$key = [System.Security.Cryptography.Aes]::GenerateKey()
 \$path = "artifacts/backup-2026-12-09/snapshot.json"
 \$data = [System.IO.File]::ReadAllBytes(\$path)
 Write-Host "Original file size: \$($data.Length)"
 Write-Host "Key length: \$($key.Length)"
 # Export key as base64 for storage
 \$b64key = [Convert]::ToBase64String(\$key)
 Write-Host "Base64 key: \$b64key"