using Microsoft.EntityFrameworkCore;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;
using Shenok.Back.EngagementService.Infrastructure.Persistence;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Repositories;

internal sealed class PlaylistRepository(EngagementDbContext dbContext) : IPlaylistRepository
{
    public async Task<Playlist?> GetAsync(PlaylistId playlistId, CancellationToken ct = default)
    {
        return await dbContext.Set<Playlist>()
            .FirstOrDefaultAsync(p => p.Id == playlistId, ct);
    }

    public async Task<Playlist?> GetByUserAsync(UserId userId, PlaylistId playlistId, CancellationToken ct = default)
    {
        return await dbContext.Set<Playlist>()
            .FirstOrDefaultAsync(p => p.Id == playlistId && p.UserId == userId, ct);
    }

    public async Task<List<Playlist>> GetByUserAsync(UserId userId, int limit = 20, int offset = 0, CancellationToken ct = default)
    {
        return await dbContext.Set<Playlist>()
            .Where(p => p.UserId == userId)
            .OrderByDescending(p => p.UpdatedAt)
            .Skip(offset)
            .Take(limit)
            .ToListAsync(ct);
    }

    public async Task AddAsync(Playlist playlist, CancellationToken ct = default)
    {
        await dbContext.Set<Playlist>().AddAsync(playlist, ct);
    }

    public Task UpdateAsync(Playlist playlist, CancellationToken ct = default)
    {
        dbContext.Set<Playlist>().Update(playlist);
        return Task.CompletedTask;
    }

    public Task RemoveAsync(Playlist playlist, CancellationToken ct = default)
    {
        dbContext.Set<Playlist>().Remove(playlist);
        return Task.CompletedTask;
    }
}