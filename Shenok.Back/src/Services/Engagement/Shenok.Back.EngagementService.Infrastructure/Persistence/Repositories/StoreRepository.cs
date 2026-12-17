using Microsoft.EntityFrameworkCore;
using Shenok.Back.EngagementService.Domain.Aggregates.Store;
using Shenok.Back.EngagementService.Domain.Repositories;
using Shenok.Back.EngagementService.Infrastructure.Persistence;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Repositories;

internal sealed class StoreRepository(EngagementDbContext dbContext) : IStoreRepository
{
    public async Task<StoreProduct?> GetByPageIdAsync(Guid pageId, CancellationToken ct = default)
    {
        return await dbContext.Set<StoreProduct>()
            .FirstOrDefaultAsync(p => p.PageId == pageId, ct);
    }

    public async Task AddAsync(StoreProduct product, CancellationToken ct = default)
    {
        await dbContext.Set<StoreProduct>().AddAsync(product, ct);
    }

    public Task UpdateAsync(StoreProduct product, CancellationToken ct = default)
    {
        dbContext.Set<StoreProduct>().Update(product);
        return Task.CompletedTask;
    }
}