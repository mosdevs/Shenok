using Shenok.Back.EngagementService.Domain.Aggregates.Store;

namespace Shenok.Back.EngagementService.Domain.Repositories;

public interface IStoreRepository
{
    Task<StoreProduct?> GetByPageIdAsync(Guid pageId, CancellationToken ct = default);
    Task AddAsync(StoreProduct product, CancellationToken ct = default);
    Task UpdateAsync(StoreProduct product, CancellationToken ct = default);
}