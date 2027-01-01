using System.Collections.Concurrent;
using Shenok.Back.EngagementService.Domain.Aggregates.VoiceLikes;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Api.Tests;

internal sealed class MemoryVoiceLikes : IVoiceLikeRepository
{
    private readonly ConcurrentDictionary<(Guid UserId, Guid VoiceId), VoiceLike> _likes = new();

    public Task<IReadOnlyList<VoiceLike>> ListAsync(Guid userId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<VoiceLike>>(_likes.Values
            .Where(item => item.UserId == userId && voiceIds.Contains(item.VoiceId))
            .OrderByDescending(item => item.CreatedAt).ToArray());

    public Task SetAsync(Guid userId, Guid voiceId, bool liked, CancellationToken cancellationToken)
    {
        if (liked) _likes.TryAdd((userId, voiceId), VoiceLike.Create(userId, voiceId, DateTimeOffset.UtcNow));
        else _likes.TryRemove((userId, voiceId), out _);
        return Task.CompletedTask;
    }
}
