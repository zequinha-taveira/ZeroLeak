# ZeroLeak Development Start Script
Write-Host "Starting ZeroLeak Environment..." -ForegroundColor Cyan

# 1. Start Database
Write-Host "Starting Database..." -ForegroundColor Yellow
docker compose up -d
if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to start Docker containers. Make sure Docker Desktop is running." -ForegroundColor Red
    exit 1
}

# 2. Check for .env
if (-not (Test-Path ".env")) {
    Write-Host "Creating .env from example..." -ForegroundColor Yellow
    Copy-Item ".env.example" ".env"
}

# 3. Install Dependencies (if needed)
if (-not (Test-Path "node_modules")) {
    Write-Host "Installing dependencies..." -ForegroundColor Yellow
    if (Get-Command pnpm -ErrorAction SilentlyContinue) {
        pnpm install
    } elseif (Get-Command npm -ErrorAction SilentlyContinue) {
        npm install
    } else {
        Write-Host "Neither pnpm nor npm found!" -ForegroundColor Red
        exit 1
    }
}

# 4. Start Development Server
Write-Host "Starting Development Server..." -ForegroundColor Green
if (Get-Command pnpm -ErrorAction SilentlyContinue) {
    pnpm dev
} else {
    npm run dev
}
