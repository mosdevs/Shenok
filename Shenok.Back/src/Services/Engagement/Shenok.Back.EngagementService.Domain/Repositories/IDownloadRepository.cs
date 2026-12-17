using Shenok.Back.EngagementService.Domain.Aggregates.Downloads;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Domain.Repositories;

public interface IDownloadRepository
{
    Task<Download?> GetAsync(UserId userId, Guid voiceId, CancellationToken ct = default);
    Task<Download?> GetByIdAsync(DownloadId downloadId, CancellationToken ct = default);
    Task<List<Download>> GetByUserAsync(UserId userId, string? status = null, int limit = 20, int offset = 0, CancellationToken ct = default);
    Task AddAsync(Download download, CancellationToken ct = default);
    Task UpdateAsync(Download download, CancellationToken ct = default);
}