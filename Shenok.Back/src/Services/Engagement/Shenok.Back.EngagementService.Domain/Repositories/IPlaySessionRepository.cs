using Shenok.Back.EngagementService.Domain.Aggregates.PlaySessions;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Domain.Repositories;

public interface IPlaySessionRepository
{
    Task<PlaySession?> GetAsync(PlaySessionId playSessionId, CancellationToken ct = default);

    /// <summary>
    /// Counts sessions for <paramref name="userId"/> that were accepted as plays (<see cref="PlaySession.Counted"/>).
    /// </summary>
    Task<int> CountByUserAsync(UserId userId, CancellationToken ct = default);

    Task AddAsync(PlaySession session, CancellationToken ct = default);
    Task UpdateAsync(PlaySession session, CancellationToken ct = default);
}
