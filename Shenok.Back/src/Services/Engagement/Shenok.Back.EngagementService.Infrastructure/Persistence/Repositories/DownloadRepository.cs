using Microsoft.EntityFrameworkCore;
using Shenok.Back.EngagementService.Domain.Aggregates.Downloads;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;
using Shenok.Back.EngagementService.Infrastructure.Persistence;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Repositories;

internal sealed class DownloadRepository(EngagementDbContext dbContext) : IDownloadRepository
{
    public async Task<Download?> GetAsync(UserId userId, Guid voiceId, CancellationToken ct = default)
    {
        return await dbContext.Set<Download>()
            .FirstOrDefaultAsync(d => d.UserId == userId && d.VoiceId == voiceId, ct);
    }

    public async Task<Download?> GetByIdAsync(DownloadId downloadId, CancellationToken ct = default)
    {
        return await dbContext.Set<Download>()
            .FirstOrDefaultAsync(d => d.Id == downloadId, ct);
    }

    public async Task<List<Download>> GetByUserAsync(UserId userId, string? status = null, int limit = 20, int offset = 0, CancellationToken ct = default)
    {
        var query = dbContext.Set<Download>().Where(d => d.UserId == userId);
        if (!string.IsNullOrEmpty(status))
            query = query.Where(d => d.Status == status);
        return await query
            .OrderByDescending(d => d.RequestedAt)
            .Skip(offset)
            .Take(limit)
            .ToListAsync(ct);
    }

    public async Task AddAsync(Download download, CancellationToken ct = default)
    {
        await dbContext.Set<Download>().AddAsync(download, ct);
    }

    public Task UpdateAsync(Download download, CancellationToken ct = default)
    {
        dbContext.Set<Download>().Update(download);
        return Task.CompletedTask;
    }
}