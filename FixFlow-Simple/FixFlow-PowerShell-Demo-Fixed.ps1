# FixFlow-Simple complete API demo
# Run this script in a SECOND PowerShell window while the backend is running.
# Backend: http://localhost:3000
# Project: D:\university\FSWD-course\FixFlow-Simple

$ErrorActionPreference = "Stop"
$BaseUrl = "http://localhost:3000/api"

Write-Host "`n=== 1. Check backend ===" -ForegroundColor Cyan
try {
    Invoke-RestMethod -Uri "$BaseUrl/categories" -Method GET | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Backend is not reachable. Start it first using: npm.cmd run start:dev" -ForegroundColor Red
    throw
}

Write-Host "`n=== 2. Alice login (Requester) ===" -ForegroundColor Cyan
$loginBody = @{
    email = "alice@campus.edu"
    password = "Campus123"
} | ConvertTo-Json

$alice = Invoke-RestMethod -Uri "$BaseUrl/auth/login" `
    -Method POST `
    -ContentType "application/json" `
    -Body $loginBody

$aliceToken = $alice.data.accessToken
if (-not $aliceToken) { throw "Alice login succeeded but accessToken was not found in response." }
Write-Host "Alice logged in successfully."

Write-Host "`n=== 3. Alice creates a plumbing complaint ===" -ForegroundColor Cyan
$requestBody = @{
    title = "Bathroom pipe leakage"
    description = "Water is leaking from the bathroom pipe."
    categoryId = 2
    building = "Block A"
    room = "101"
    priority = "HIGH"
} | ConvertTo-Json

$newRequest = Invoke-RestMethod -Uri "$BaseUrl/requests" `
    -Method POST `
    -Headers @{ Authorization = "Bearer $aliceToken" } `
    -ContentType "application/json" `
    -Body $requestBody

$requestId = $newRequest.data.id
if (-not $requestId) { throw "Request was created but its ID was not found at data.id. Inspect the response above." }
Write-Host "Complaint created. Request ID: $requestId"
$newRequest | ConvertTo-Json -Depth 10

Write-Host "`n=== 4. Dispatcher login ===" -ForegroundColor Cyan
$dispatcherBody = @{
    email = "dispatcher@campus.edu"
    password = "Campus123"
} | ConvertTo-Json

$dispatcher = Invoke-RestMethod -Uri "$BaseUrl/auth/login" `
    -Method POST `
    -ContentType "application/json" `
    -Body $dispatcherBody

$dispatcherToken = $dispatcher.data.accessToken
if (-not $dispatcherToken) { throw "Dispatcher accessToken not found." }
Write-Host "Dispatcher logged in successfully."

Write-Host "`n=== 5. Dispatcher dashboard (should show unassigned OPEN complaint) ===" -ForegroundColor Cyan
Invoke-RestMethod -Uri "$BaseUrl/dashboard" `
    -Method GET `
    -Headers @{ Authorization = "Bearer $dispatcherToken" } |
    ConvertTo-Json -Depth 10

Write-Host "`n=== 6. Dispatcher assigns complaint to Bilal (technician ID 4) ===" -ForegroundColor Cyan
$assignBody = @{ technicianId = 4 } | ConvertTo-Json

$assigned = Invoke-RestMethod -Uri "$BaseUrl/requests/$requestId/assign" `
    -Method PATCH `
    -Headers @{ Authorization = "Bearer $dispatcherToken" } `
    -ContentType "application/json" `
    -Body $assignBody

$assigned | ConvertTo-Json -Depth 10

Write-Host "`n=== 7. Bilal login (Plumbing Technician) ===" -ForegroundColor Cyan
$bilalBody = @{
    email = "tech.plumbing@campus.edu"
    password = "Campus123"
} | ConvertTo-Json

$bilal = Invoke-RestMethod -Uri "$BaseUrl/auth/login" `
    -Method POST `
    -ContentType "application/json" `
    -Body $bilalBody

$bilalToken = $bilal.data.accessToken
if (-not $bilalToken) { throw "Bilal accessToken not found." }
Write-Host "Bilal logged in successfully."

Write-Host "`n=== 8. Bilal dashboard (should show assigned complaint) ===" -ForegroundColor Cyan
Invoke-RestMethod -Uri "$BaseUrl/dashboard" `
    -Method GET `
    -Headers @{ Authorization = "Bearer $bilalToken" } |
    ConvertTo-Json -Depth 10

Write-Host "`n=== 9. Bilal starts the work: ASSIGNED -> IN_PROGRESS ===" -ForegroundColor Cyan
Invoke-RestMethod -Uri "$BaseUrl/requests/$requestId/start" `
    -Method PATCH `
    -Headers @{ Authorization = "Bearer $bilalToken" } |
    ConvertTo-Json -Depth 10

Write-Host "`n=== 10. Bilal resolves the complaint: IN_PROGRESS -> RESOLVED ===" -ForegroundColor Cyan
$resolveBody = @{
    resolutionNote = "Bathroom pipe leakage repaired successfully."
} | ConvertTo-Json

Invoke-RestMethod -Uri "$BaseUrl/requests/$requestId/resolve" `
    -Method PATCH `
    -Headers @{ Authorization = "Bearer $bilalToken" } `
    -ContentType "application/json" `
    -Body $resolveBody |
    ConvertTo-Json -Depth 10

Write-Host "`n=== 11. Alice closes the resolved complaint: RESOLVED -> CLOSED ===" -ForegroundColor Cyan
Invoke-RestMethod -Uri "$BaseUrl/requests/$requestId/close" `
    -Method PATCH `
    -Headers @{ Authorization = "Bearer $aliceToken" } |
    ConvertTo-Json -Depth 10

Write-Host "`n=== DEMO FINISHED ===" -ForegroundColor Green
Write-Host "Request ID: $requestId"
Write-Host "Expected final status: CLOSED"
Write-Host "Note: data is stored in RAM and will reset when the backend process restarts."
