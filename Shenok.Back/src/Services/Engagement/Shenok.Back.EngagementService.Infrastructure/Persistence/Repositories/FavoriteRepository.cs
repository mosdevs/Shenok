using Microsoft.EntityFrameworkCore;
using Shenok.Back.EngagementService.Domain.Aggregates.Favorites;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;
using Shenok.Back.EngagementService.Infrastructure.Persistence;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Repositories;

internal sealed class FavoriteRepository(EngagementDbContext dbContext) : IFavoriteRepository
{
    public async Task<Favorite?> GetAsync(UserId userId, PageId pageId, CancellationToken ct = default)
    {
        return await dbContext.Set<Favorite>()
            .FirstOrDefaultAsync(f => f.UserId == userId && f.PageId == pageId, ct);
    }

    public async Task<List<Favorite>> GetByUserAsync(UserId userId, int limit = 20, int offset = 0, CancellationToken ct = default)
    {
        return await dbContext.Set<Favorite>()
            .Where(f => f.UserId == userId)
            .OrderByDescending(f => f.CreatedAt)
            .Skip(offset)
            .Take(limit)
            .ToListAsync(ct);
    }

    public async Task AddAsync(Favorite favorite, CancellationToken ct = default)
    {
        await dbContext.Set<Favorite>().AddAsync(favorite, ct);
    }

    public Task RemoveAsync(Favorite favorite, CancellationToken ct = default)
    {
        dbContext.Set<Favorite>().Remove(favorite);
        return Task.CompletedTask;
    }

    public async Task<bool> ExistsAsync(UserId userId, PageId pageId, CancellationToken ct = default)
    {
        return await dbContext.Set<Favorite>()
            .AnyAsync(f => f.UserId == userId && f.PageId == pageId, ct);
    }
}