# Running Fresh — Shenok

**Purpose:** make sure that every time you run Shenok on Windows you are executing the **latest code from GitHub**, backed by **freshly built Docker images** and **freshly created containers** — no stale images, no recycled containers, no old database data.

This is the Windows companion to [`WinRun.md`](./WinRun.md). It focuses on the Docker side of the backend; see `WinRun.md` for the Visual Studio / Expo Go details.

---

## 1. Why an old version keeps running after `git pull`

`git pull` only updates files on disk. Docker does **not** automatically rebuild images or recreate containers, so these things can silently serve the old version:

| Cause | What happens |
|-------|--------------|
| Existing tagged image | An image tagged `shenok-content:latest` already exists locally, so Docker runs it instead of building from your just-pulled code. |
| MCR tag caching | Base images such as `mcr.microsoft.com/dotnet/sdk:10.0` or `aspnet:10.0` can move upstream, but your locally cached copy wins unless you explicitly `--pull`. |
| Container reuse | `docker start` on a stopped container resurrects its old filesystem and old code. |
| Named volumes | Postgres, RabbitMQ, and Azurite data lives in Docker volumes. `docker compose down` without `-v` leaves the old databases behind. |
| Aspire skips a rebuild | The Content API is wired through `AddDockerfile` (`src/Services/Content/Shenok.Back.ContentService.Api/Dockerfile`). Aspire may consider the existing image current and skip rebuilding it. |
| Docker Desktop context | On Windows, images live inside the Docker Desktop VM (WSL2 backend or Hyper-V). Switching contexts or container modes can make old images linger while appearing "missing." |

**Bottom line:** after every pull, you must explicitly stop/remove containers, purge old images, wipe volumes (for clean databases), rebuild without cache, and then start.

---

## 2. Prerequisites (Windows)

- **Docker Desktop for Windows** running, **WSL 2 backend**, **Linux containers**.
- `docker` and `docker compose` on PATH:
  ```powershell
  docker --version
  docker compose version
  ```
- .NET 10 SDK, Node.js 20+ LTS, Git.
- If you run Content outside the container (host fallback): `ffmpeg` and `ffprobe` on PATH.

If `docker` is not found in PowerShell, Docker Desktop isn't on PATH. Add it or use Docker Desktop's bundled terminal:
```
C:\Program Files\Docker\Docker\resources\bin
```

---

## 3. The fresh-run ritual (do this every time you pull)

Run in PowerShell at the repo root, e.g. `C:\Users\you\Desktop\Shenok\`.

### Step 0 — Get the latest code
```powershell
git pull --ff-only
```

To discard local changes and match GitHub exactly:
```powershell
git fetch origin
git reset --hard origin/main   # DISCARDS all uncommitted local changes
```

### Step 1 — Stop the running app
- Stop Visual Studio debugging (Shift + F5) or close the terminal running `dotnet run`.
- Kill stray `dotnet` processes:
```powershell
Get-Process dotnet -ErrorAction SilentlyContinue | Stop-Process -Force
```

### Step 2 — Remove all containers (never just "stop")
A stopped container still holds the old image layer.

```powershell
# If you maintain your own docker-compose.yml on Windows:
docker compose down -v --remove-orphans

# Remove every container (Shenok and otherwise)
$ids = docker ps -aq
if ($ids) { $ids | ForEach-Object { docker rm -f $_ } }
```

### Step 3 — Purge old images
```powershell
# See what Shenok-related images exist
docker images | Select-String "shenok|content|postgres|rabbit|azurite|mcr.microsoft.com/dotnet"

# Force-remove the Content image by name or ID
docker rmi -f shenok-content:latest

# Prune all unused images and the build cache
docker image prune -a -f
docker builder prune -f
```

### Step 4 — Wipe volumes for a clean database
Postgres data survives `docker compose down` in named volumes. For a fully fresh database:
```powershell
docker volume prune -f
```
List volumes first with `docker volume ls` if you want to remove only Shenok-related ones.

> Skip this step only if you intentionally want to keep local database data — but old data plus new code can cause migration errors. When in doubt, wipe.

### Step 5 — Pull base images fresh
```powershell
docker pull mcr.microsoft.com/dotnet/sdk:10.0
docker pull mcr.microsoft.com/dotnet/aspnet:10.0
docker pull postgres:16
docker pull rabbitmq:3-management
docker pull mcr.microsoft.com/azure-storage/azurite
```
Aspire manages the Postgres/RabbitMQ/Azurite container images itself (via `Aspire.Hosting.PostgreSQL`, `Aspire.Hosting.RabbitMQ`, `Aspire.Hosting.Azure.Storage` in `AppHost.cs`); pulling them locally guarantees the AppHost starts from current images rather than a stale cache.

### Step 6 — Build the Content image from scratch (no cache)
The Content API is the only service that runs as a Docker image:

- **Dockerfile:** `Shenok.Back/src/Services/Content/Shenok.Back.ContentService.Api/Dockerfile`
- **Build context:** `Shenok.Back` (the API references the shared projects)

```powershell
docker build --no-cache --pull `
    -t shenok-content:latest `
    -f Shenok.Back/src/Services/Content/Shenok.Back.ContentService.Api/Dockerfile `
    Shenok.Back
```

- `--no-cache` ignores every cached layer.
- `--pull` always re-downloads the base images instead of using the cache.

**Windows Dockerfile note:** continuation lines in the Dockerfile use `\` (Linux style). Do **not** use `^` — the Linux container shell won't understand it and the build fails. This is a common Windows copy/paste mistake.

### Step 7 — Run the backend

**Path A — Aspire AppHost (default):**
```powershell
cd Shenok.Back
dotnet run --project src/AppHost/Shenok.Back.AppHost/Shenok.Back.AppHost.csproj
```

Aspire then (re)creates the Postgres, RabbitMQ, and Azurite containers and runs the Content image. Because you removed the old Content image in Steps 3 and 6, Aspire builds it from the just-pulled code.

- Aspire Dashboard: `http://localhost:15888`
- Gateway: `http://localhost:5080` (health: `http://localhost:5080/health`)

**Path B — Your own `docker-compose.yml` (if you maintain one on Windows):**
```powershell
docker compose up -d --build
```
`--build` forces image rebuilds; add `--no-cache` per service where supported.

### Step 8 — Verify you're actually running fresh
```powershell
# Containers should show "Created" seconds ago, not days ago
docker ps

# Image should carry today's timestamp
docker images | Select-String shenok

# Confirm which image a container is running
docker inspect <container-id-or-name> --format "{{.Config.Image}}"

# Backend health
curl http://localhost:5080/health

# Aspire Dashboard: all resources green
start http://localhost:15888
```

---

## 4. Windows-specific gotchas

- **Docker Desktop engine:** Make sure Docker Desktop is running and set to **Linux containers** before any `docker` command. Shenok targets Linux images; Windows-container mode will not work.
- **File sharing:** The Docker build context is `Shenok.Back`. Docker Desktop must be able to read that folder (Docker Desktop Settings → Resources → File sharing, or WSL2 integration).
- **Line endings:** The checked-in Dockerfile uses `\` continuations. If you edit it on Windows, keep `\`, never `^`.
- **Ports:** Gateway 5080, Aspire Dashboard 15888. Postgres/RabbitMQ/Azurite ports are assigned dynamically by Aspire — read them from the Dashboard. Check conflicts with `netstat -ano | findstr :5080` and kill with `taskkill /PID <pid> /F`.
- **`docker` not on PATH:** noted in `HostPlan.md` for this machine — use the full path under `C:\Program Files\Docker\Docker\resources\bin` or Docker Desktop's terminal.
- **Nuclear option:** if nothing helps, reset Docker Desktop completely: Settings → Reset → "Factory defaults" / "Delete all data". This wipes all images, containers, and volumes; then re-run the ritual above.

---

## 5. One-shot PowerShell reset script

Save this as `Reset-ShenokDocker.ps1` at the repo root and run it before starting:

```powershell
param(
    [switch]$NukeVolumes,
    [switch]$HardReset
)

if ($HardReset) {
    git fetch origin
    git reset --hard origin/main      # discards local changes
} else {
    git pull --ff-only
}

# Stop app processes
Get-Process dotnet -ErrorAction SilentlyContinue | Stop-Process -Force

# Remove containers
$ids = docker ps -aq
if ($ids) { $ids | ForEach-Object { docker rm -f $_ } }

# Remove images
docker rmi -f shenok-content:latest 2>$null
docker image prune -a -f
docker builder prune -f

if ($NukeVolumes) {
    docker volume prune -f
}

# Pull base images + rebuild Content image fresh
docker pull mcr.microsoft.com/dotnet/sdk:10.0
docker pull mcr.microsoft.com/dotnet/aspnet:10.0
docker build --no-cache --pull -t shenok-content:latest `
    -f Shenok.Back/src/Services/Content/Shenok.Back.ContentService.Api/Dockerfile `
    Shenok.Back

Write-Host "Docker is fresh. Now run: cd Shenok.Back && dotnet run --project src/AppHost/Shenok.Back.AppHost/Shenok.Back.AppHost.csproj"
```

Usage: `.\Reset-ShenokDocker.ps1 -NukeVolumes`

---

## 6. Frontend freshness (Expo / React Native)

```powershell
cd Shenok.Frontend

# Wipe node_modules and lockfile, install exactly what package.json declares
Remove-Item -Recurse -Force node_modules, package-lock.json -ErrorAction SilentlyContinue
npm ci

# Clear Metro / Expo cache so the phone runs the latest bundle
npx expo start -c
```

On the phone, force-quit Expo Go and re-scan the QR code (or clear the app cache) so the old bundle isn't served from the Expo client cache.

---

## 7. Quick checklist

- [ ] `git pull --ff-only` (or `git reset --hard origin/main`)
- [ ] `dotnet` processes stopped / Visual Studio closed
- [ ] All containers removed (`docker rm -f`), not merely stopped
- [ ] Old images removed / pruned (`docker image prune -a -f`)
- [ ] Volumes wiped (`docker volume prune -f`) if you want a clean database
- [ ] Base images re-pulled (`docker pull` / `--pull` on build)
- [ ] Content image built with `--no-cache --pull`
- [ ] AppHost started; Aspire Dashboard resources green
- [ ] `curl http://localhost:5080/health` responds
- [ ] Frontend: `npm ci` + `npx expo start -c`

---

## 8. Troubleshooting

| Symptom | Fix |
|---------|-----|
| `docker: command not found` | Docker Desktop not running or not on PATH — start Docker Desktop, add its `resources\bin` folder to PATH. |
| Old image still running after rebuild | You started a stopped container instead of recreating it. `docker rm -f` it first, then run. |
| `repository ... already exists` | Remove the old tag first: `docker rmi -f <name:tag>`. |
| Volume in use, can't remove | Stop/remove the containers using it (`docker rm -f`), then `docker volume rm`. |
| MCR pull rate limit | Wait and retry; `--pull` only when doing a fresh run. |
| Migration errors | Old code + new schema. Run the ritual in order: pull code first, then fresh containers. |
| Content container fails | Verify build context is `Shenok.Back` and Dockerfile continuations are `\` not `^`; check `docker logs <container>`. |

---

*Companion documents: [`WinRun.md`](./WinRun.md) (Visual Studio + Expo Go on Windows), [`README.md`](./README.md) (project overview), [`HostPlan.md`](./HostPlan.md) (AppHost / Content image plan).*