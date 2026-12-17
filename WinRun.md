# Shenok Full-Stack Windows Development Guide

This guide covers running the Shenok backend (ASP.NET Core + Aspire) and frontend (Expo/React Native) on Windows, testing on mobile with Expo Go, and accessing PostgreSQL via pgAdmin.

---

## Prerequisites

### Required Software

| Software | Version | Download |
|----------|---------|----------|
| **Visual Studio 2022** | 17.10+ (Community/Pro/Enterprise) | [visualstudio.microsoft.com](https://visualstudio.microsoft.com/) |
| **.NET 10 SDK** | Preview (included in VS 17.10+) | [dotnet.microsoft.com](https://dotnet.microsoft.com/download/dotnet/10.0) |
| **Node.js** | 20+ LTS | [nodejs.org](https://nodejs.org/) |
| **Git** | Latest | [git-scm.com](https://git-scm.com/) |
| **pgAdmin 4** | Latest | [pgadmin.org](https://www.pgadmin.org/) |
| **Expo Go** | Mobile app | App Store / Google Play |

### Visual Studio Workloads Required
- **ASP.NET and web development**
- **.NET Aspire SDK** (individual component)
- **Mobile development with .NET** (optional, for MAUI)

---

## Project Structure Overview

```
Shenok/
├── Shenok.Back/          # Backend (.NET 10, Aspire)
│   └── Shenok.Back.slnx  # Solution file
├── Shenok.Frontend/      # Frontend (Expo + React Native + TypeScript)
│   ├── package.json
│   ├── app.json
│   └── .env.example
└── WinRun.md             # This file
```

### Backend Services (via Aspire)
| Service | Port | Description |
|---------|------|-------------|
| **Gateway API** | 5080 | Main entry point (public API) |
| Identity API | 5203 | Auth, users, OTP |
| Content API | 5117 | Pages, voices, media |
| Engagement API | 5217 | Favorites, playlists, downloads, store |
| Recognition API | 5xxx | Audio scanning |
| PostgreSQL | 5432 | Database (Aspire-managed) |
| RabbitMQ | 5672/15672 | Message broker |
| Azurite (Blob Storage) | 10000 | Local Azure Storage emulator |

---

## 1. Backend Setup (Visual Studio)

### 1.1 Open Solution

```bash
# Clone if not already
git clone <your-repo-url>
cd Shenok/Shenok.Back
```

1. Open **Shenok.Back.slnx** in Visual Studio 2022
2. Wait for NuGet restore to complete
3. Set **Shenok.Back.AppHost** as the **Startup Project**

### 1.2 Configure User Secrets (Development)

Aspire uses user secrets for sensitive config. Run in **Developer PowerShell for VS 2022**:

```powershell
cd Shenok.Back/src/AppHost/Shenok.Back.AppHost
dotnet user-secrets set "internal-api-key" "dev-internal-key"
dotnet user-secrets set "jwt-signing-key" "dev-only-signing-key-32-characters"
dotnet user-secrets set "playback-signing-key" "dev-only-playback-signing-key-32b"
```

> These match `appsettings.Development.json` in Gateway API. For production, use proper secrets management.

### 1.3 Run Backend (F5)

1. Press **F5** or click **Start Debugging**
2. Aspire Dashboard opens at `http://localhost:15888` (shows all services, logs, traces)
3. Gateway API available at `http://localhost:5080`
4. Swagger UI: `http://localhost:5080/scalar` (or `/swagger`)

### 1.4 Verify Backend Health

```powershell
# Test Gateway health
curl http://localhost:5080/health

# Test identity endpoint
curl http://localhost:5080/api/identity/health
```

---

## 2. Frontend Setup (Expo)

### 2.1 Install Dependencies

```powershell
cd Shenok.Frontend
npm install
```

### 2.2 Configure Environment

```powershell
# Copy example env
cp .env.example .env
```

Edit `.env` for your setup:

```env
# For Android Emulator (default)
EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:5080

# For iOS Simulator
# EXPO_PUBLIC_API_BASE_URL=http://localhost:5080

# For physical device (replace with YOUR Windows LAN IP)
# EXPO_PUBLIC_API_BASE_URL=http://192.168.1.XXX:5080

# Demo content toggle
EXPO_PUBLIC_ENABLE_DEMO_CONTENT=true
```

> **Find your Windows LAN IP**: Run `ipconfig` in PowerShell, look for "IPv4 Address" under your Wi-Fi/Ethernet adapter (e.g., `192.168.1.42`)

### 2.3 Start Expo Dev Server

```powershell
npx expo start
```

Options displayed:
- **a** - Android Emulator
- **i** - iOS Simulator (macOS only)
- **w** - Web browser
- **QR Code** - Scan with Expo Go on physical device

---

## 3. Mobile Testing with Expo Go

### 3.1 Physical Device (Recommended)

**Prerequisites:**
- Phone and PC on **same Wi-Fi network**
- Windows Firewall allows inbound on port **5080** and **8081** (Expo Metro)

**Windows Firewall Rule (PowerShell Admin):**
```powershell
New-NetFirewallRule -DisplayName "Expo Metro" -Direction Inbound -LocalPort 8081 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "Gateway API" -Direction Inbound -LocalPort 5080 -Protocol TCP -Action Allow
```

**Steps:**
1. Open **Expo Go** app on phone
2. Scan QR code from terminal (`npx expo start`)
3. App loads and connects to `EXPO_PUBLIC_API_BASE_URL`

> **Important**: For physical device, `.env` **must** use your LAN IP (not localhost/10.0.2.2)

### 3.2 Android Emulator

```powershell
# In Android Studio: create AVD (API 34+)
# Then:
npx expo start --android
```
- Uses `10.0.2.2:5080` automatically (emulator → host mapping)

### 3.3 iOS Simulator (macOS only)

Not available on Windows. Use physical device or web.

### 3.4 Web Browser (Quick Testing)

```powershell
npx expo start --web
```
Opens `http://localhost:8081` - useful for UI iteration.

---

## 4. Database Access with pgAdmin

### 4.1 Connection Details (Aspire Default)

Aspire provisions PostgreSQL with random credentials. Find them in **Aspire Dashboard** → **Resources** → **postgres** → **Connection String**.

Typical format:
```
Host=localhost;Port=XXXXX;Database=postgres;Username=postgres;Password=XXXXX;Pooling=true
```

> **Note**: Port changes each run. Check Aspire Dashboard for current port.

### 4.2 Configure pgAdmin

1. Open **pgAdmin 4**
2. Right-click **Servers** → **Register** → **Server...**
3. **General** tab:
   - Name: `Shenok Local (Aspire)`
4. **Connection** tab:
   - Host: `localhost`
   - Port: `<from Aspire Dashboard>` (e.g., 5432, 5433, etc.)
   - Database: `postgres`
   - Username: `postgres`
   - Password: `<from Aspire Dashboard>`
5. Click **Save**

### 4.3 Access Individual Databases

Aspire creates 4 databases:
| Database | Purpose |
|----------|---------|
| `identity` | Users, roles, OTP |
| `content` | Pages, voices, media metadata |
| `engagement` | Favorites, playlists, downloads, store |
| `recognition` | Scan receipts, waveforms |

Expand server → Databases → select one → **Query Tool** to run SQL.

### 4.4 Persistent Database (Optional)

For stable port/credentials across restarts, use Docker:

```yaml
# docker-compose.yml (place in Shenok.Back/)
services:
  postgres:
    image: postgres:16
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_MULTIPLE_DATABASES: identity,content,engagement,recognition
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  pgdata:
```

```powershell
docker-compose up -d
```

Then update **AppHost.cs** to use external PostgreSQL:
```csharp
// Replace builder.AddPostgres("postgres") with:
var postgres = builder.AddConnectionString("postgres", "Host=localhost;Port=5432;Username=postgres;Password=postgres");
```

---

## 5. Visual Studio Debugging Tips

### 5.1 Debug All Services

Aspire Dashboard (`http://localhost:15888`) shows:
- **Console logs** for each service
- **Structured logs** (filter by level)
- **Distributed traces** (W3C TraceContext)
- **Resource health** (CPU, memory)

### 5.2 Hot Reload

- **Backend**: Edit .cs files → `dotnet watch` auto-restarts (configure in launchSettings.json)
- **Frontend**: Expo Fast Refresh auto-updates on save

### 5.3 Launch Profiles

Each service has `Properties/launchSettings.json`. For Gateway:
```json
{
  "profiles": {
    "http": {
      "commandName": "Project",
      "launchBrowser": false,
      "applicationUrl": "http://localhost:5080",
      "environmentVariables": {
        "ASPNETCORE_ENVIRONMENT": "Development"
      }
    }
  }
}
```

### 5.4 Debug Unit Tests

- **Test Explorer** → Run tests
- Filter by project: `Engagement`, `Gateway`, `Content`, etc.

---

## 6. Common Issues & Fixes

### 6.1 Port Conflicts

```powershell
# Check what's using port 5080
netstat -ano | findstr :5080

# Kill process
taskkill /PID <PID> /F
```

### 6.2 Aspire Dashboard Won't Open

- Check `http://localhost:15888` manually
- Ensure port 15888 not blocked by firewall

### 6.3 Frontend Can't Connect to Backend

| Scenario | Fix |
|----------|-----|
| Android Emulator | Use `http://10.0.2.2:5080` |
| iOS Simulator | Use `http://localhost:5080` |
| Physical Device | Use `http://<YOUR_LAN_IP>:5080` + firewall rules |
| Web | Use `http://localhost:5080` + CORS (configured in Gateway) |

### 6.4 Database Migration Errors

```powershell
# Run migrations manually (from Shenok.Back root)
cd src/Services/Engagement/Shenok.Back.EngagementService.Infrastructure
dotnet ef database update --startup-project ../../../AppHost/Shenok.Back.AppHost
```

### 6.5 Node/Expo Version Issues

```powershell
# Use nvm-windows to manage Node versions
nvm install 20
nvm use 20

# Clear Expo cache
npx expo start -c
```

---

## 7. Useful Commands Reference

### Backend (PowerShell)

```powershell
# Build solution
dotnet build Shenok.Back.slnx

# Run tests
dotnet test --filter "FullyQualifiedName~Gateway"
dotnet test --filter "FullyQualifiedName~Engagement"

# Add migration (Engagement)
cd src/Services/Engagement/Shenok.Back.EngagementService.Infrastructure
dotnet ef migrations add MigrationName --startup-project ../../../AppHost/Shenok.Back.AppHost

# Run AppHost directly
cd src/AppHost/Shenok.Back.AppHost
dotnet run
```

### Frontend (PowerShell/CMD)

```powershell
# Install deps
npm install

# Start with cache clear
npx expo start -c

# TypeScript check
npm run typecheck

# Build for Android (EAS or local)
npm run export:android

# Lint (if configured)
npm run lint
```

---

## 8. Architecture Overview for Debugging

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Expo Go    │────▶│  Gateway API     │────▶│  Identity API   │
│  (Mobile)   │:5080│  (Port 5080)     │     │  (Port 5203)    │
└─────────────┘     └────────┬─────────┘     └─────────────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌──────────┐  ┌────────────┐  ┌──────────────┐
        │ Content  │  │ Engagement │  │ Recognition  │
        │  API     │  │    API     │  │    API       │
        │ (5117)   │  │  (5217)    │  │  (5xxx)      │
        └──────────┘  └────────────┘  └──────────────┘
              │              │              │
              └──────────────┼──────────────┘
                             ▼
                    ┌─────────────────┐
                    │   PostgreSQL    │
                    │  (4 Databases)  │
                    └─────────────────┘
```

---

## 9. Next Steps

- [ ] Set up **EAS Build** for production mobile builds
- [ ] Configure **GitHub Actions** for CI/CD
- [ ] Add **Serilog** + **Seq** for centralized logging
- [ ] Set up **OpenTelemetry** + **Jaeger** for distributed tracing
- [ ] Configure **Azure Container Apps** / **AKS** for deployment

---

## Quick Start Checklist

- [ ] Visual Studio 2022 + .NET 10 SDK installed
- [ ] Node.js 20+ installed
- [ ] `Shenok.Back.slnx` opens and builds
- [ ] User secrets configured for AppHost
- [ ] Aspire Dashboard opens on F5
- [ ] Gateway API responds at `http://localhost:5080/health`
- [ ] `npm install` in Shenok.Frontend succeeds
- [ ] `.env` configured with correct API URL
- [ ] `npx expo start` shows QR code
- [ ] Expo Go on phone loads app
- [ ] pgAdmin connects to Aspire PostgreSQL

---

*Generated for Shenok project — Windows + Visual Studio + Expo Go workflow*