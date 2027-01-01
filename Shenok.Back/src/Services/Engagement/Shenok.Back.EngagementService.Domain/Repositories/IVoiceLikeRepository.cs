using Shenok.Back.EngagementService.Domain.Aggregates.VoiceLikes;

namespace Shenok.Back.EngagementService.Domain.Repositories;

public interface IVoiceLikeRepository
{
    Task<IReadOnlyList<VoiceLike>> ListAsync(Guid userId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken);
    Task SetAsync(Guid userId, Guid voiceId, bool liked, CancellationToken cancellationToken);
}
