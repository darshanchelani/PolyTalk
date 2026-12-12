# Local development only. Run from PowerShell: .\scripts\start-docker.ps1
# This script never prints, overwrites, or edits an existing .env file.
$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error 'Docker was not found. Install Docker Desktop and open a new PowerShell window.'
    exit 1
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Error 'Docker Desktop is not running or is not ready. Start it and try again.'
    exit 1
}

if (-not (Test-Path '.env')) {
    Copy-Item '.env.example' '.env'
    Write-Host 'Created .env from .env.example. No existing settings were overwritten.'
    Write-Host 'Edit .env: set the same URL-safe local database password in POSTGRES_PASSWORD, DATABASE_URL and DOCKER_DATABASE_URL.'
    Write-Host 'For Clerk sign-in in Docker, configure the Clerk publishable and secret keys in .env locally. Do not share them.'
    Write-Host 'Save the file, then run this script again.'
    exit 1
}

Write-Host 'Pulling the PostgreSQL image...'
docker compose pull postgres
if ($LASTEXITCODE -ne 0) { throw 'Could not pull the PostgreSQL image. Check your .env and network connection.' }

Write-Host 'Building the PolyTalk application image...'
docker compose build app
if ($LASTEXITCODE -ne 0) { throw 'Could not build the application image.' }

Write-Host 'Starting PostgreSQL...'
docker compose up -d postgres
if ($LASTEXITCODE -ne 0) { throw 'Could not start PostgreSQL.' }

Write-Host 'Applying database migrations...'
docker compose run --rm migrate
if ($LASTEXITCODE -ne 0) { throw 'Database migrations failed. The application was not started; inspect the error before retrying.' }

Write-Host 'Starting PolyTalk...'
docker compose up -d app worker
if ($LASTEXITCODE -ne 0) { throw 'Could not start the application.' }

Write-Host 'Started. Open http://localhost:3000'
Write-Host 'To stop containers without removing data: docker compose stop'
Write-Host 'Calling requires LiveKit, Azure, and language settings in .env. Review worker logs with docker compose logs worker.'
