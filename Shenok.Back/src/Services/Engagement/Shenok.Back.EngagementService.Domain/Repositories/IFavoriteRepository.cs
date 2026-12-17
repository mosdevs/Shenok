using Shenok.Back.EngagementService.Domain.Aggregates.Favorites;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Domain.Repositories;

public interface IFavoriteRepository
{
    Task<Favorite?> GetAsync(UserId userId, PageId pageId, CancellationToken ct = default);
    Task<List<Favorite>> GetByUserAsync(UserId userId, int limit = 20, int offset = 0, CancellationToken ct = default);
    Task AddAsync(Favorite favorite, CancellationToken ct = default);
    Task RemoveAsync(Favorite favorite, CancellationToken ct = default);
    Task<bool> ExistsAsync(UserId userId, PageId pageId, CancellationToken ct = default);
}