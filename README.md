# Shenok

Audio-centric mobile application with a **.NET microservices backend** (DDD) and a **React Native / Expo** frontend (Persian, RTL design).

---

## What Shenok is

Shenok lets listeners discover and play audio Pages (channels/shows) built of ordered Voices (clips). A signature feature is **waveform scanning**: the user photographs a printed/on-screen stylized waveform graphic, which decodes to an exact `WaveformCode` (no fuzzy matching) and unlocks the target Voice or Page.

## Repository layout

```
Shenok/                          # repository root
├── Shenok.Back/                 # .NET backend (net10.0)
│   ├── Shenok.Back.slnx
│   ├── src/
│   │   ├── Shared/                       # shared kernel, abstractions, API shared, waveform codec
│   │   ├── AppHost/Shenok.Back.AppHost   # .NET Aspire local orchestrator (only Aspire ref)
│   │   ├── Gateway/...                   # only public ingress (BFF)
│   │   └── Services/
│   │       ├── Identity/...              # auth, OTP, JWT, profiles, roles
│   │       ├── Content/...               # Pages, Voices, waveforms, HLS packaging, outbox, counters
│   │       ├── Engagement/...            # follow, unlock, scan receipt, progress, listening
│   │       └── Recognition/...           # waveform decode + index projection
│   └── tests/                          # xUnit domain, application, infrastructure, API tests
├── Shenok.Frontend/             # React Native / Expo mobile app
│   ├── src/, assets/, package.json
│   └── BACKEND_API_GAPS.md
├── documents/                   # Cursor implementation notes
├── plan.md                      # phase plan (phases 0–6)
├── scope.md                     # product contract / source of truth
├── Remainings.md                # current gap list (authoritative for remaining work)
├── HostPlan.md                  # AppHost build plan
└── README.md                    # this file
```

## Backend services

| Service | Responsibility |
|---|---|
| **Identity** | Registration, phone/email OTP, login, refresh, logout, profile, roles, JWT (`sub`, `username`, `roles`, `verified`) |
| **Content** | Pages, Voices, waveform mappings, blob upload, FFmpeg HLS packaging, signed playlists, private segments, outbox (`WaveformRegistered`/`WaveformRevoked`), counter projections |
| **Engagement** | Follow/unfollow, unlock, `ScanReceipt` (idempotent on client `scanId`), progress, listening state, play sessions, counter commands |
| **Recognition** | Waveform image decode (`POST /internal/decode`), inbox, `WaveformIndexEntry` projection, RabbitMQ consumer |
| **Gateway** | Only public ingress; JWT `VerifiedCaller` from `sub`; scan saga (Flow B), identity proxy, creator proxy, page-list playback, downstream clients |

### Shared projects
- `Shenok.Back.SharedKernel` — `AggregateRoot`, domain events, `DomainException` only (no ASP.NET/EF)
- `Shenok.Back.Application.Abstractions` — `IUseCase<TRequest,TResult>`, exceptions
- `Shenok.Back.Api.Shared` — correlation-id middleware, problem-details, FluentValidation filter, health checks, use-case registration
- `Shenok.Back.WaveformCodec` — pure codec: shortened RS(12,8) over GF(64), 24 bars × 8 heights × 3 bits (layout v2), no EF/ASP.NET/image IO

## Frontend

`Shenok.Frontend/` — React Native / Expo.
- `npm install && npm start` — dev server (Expo dev build or Go; `npm run web` for browser)
- `npm run typecheck` — type check
- `npm run export:android` — Android export
- Connects to the public Gateway (default `http://10.0.2.2:5080` on Android emulator, `http://localhost:5080` on iOS simulator)
- Gaps tracked in `Shenok.Frontend/BACKEND_API_GAPS.md`

Implemented flows: sign-in/register/OTP/secure session, page discovery + search, follows/favorites, camera/gallery scan + signed HLS playback with progress/resume, profile/password/logout, limited creator tools.

## How to run

Backend (local Aspire stack):
```
cd Shenok.Back
dotnet build Shenok.Back.slnx
dotnet test Shenok.Back.slnx       # xUnit; no broker required (Messaging:Enabled=false)
dotnet run --project src/AppHost/Shenok.Back.AppHost
```
The AppHost wires one Postgres database per service, Azurite, and RabbitMQ, and maps configuration to `ConnectionStrings__*` and `Messaging__Enabled`. The Gateway is the only public ingress (port 5080 behind the Aspire proxy).

Frontend:
```
cd Shenok.Frontend
npm install
npm start
```

## Status

Per `plan.md` and `Remainings.md`, phases 0–6 are complete in code and tests (Foundation, Identity, Content + codec, Engagement, Gateway, Recognition bus, Counters). Remaining emphasis: an end-to-end pass of Flows A–F; notifications, recommendations, search, and Kubernetes are intentionally deferred. `Remainings.md` is the authoritative gap list.

## Key contracts

- Gateway is the only public ingress; internal services are not on the public port.
- Mobile client never sends `userId`; the Gateway reads the caller from the access-token `sub` claim.
- `ScanReceipt` is unique on the client-generated `scanId`; retries are idempotent (no double unlock/follow/play).
- `SubscriberCount` never below zero; `PlayCount` counts one play per play session.
- `appsettings.json` keeps `Messaging:Enabled` false for local/test runs.

---

*Backend contract details: `scope.md`. Frontend contract: `Shenok.Frontend/FrontEndInstructions.md`. Remaining work: `Remainings.md`.*
