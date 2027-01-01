using Microsoft.EntityFrameworkCore;
using Shenok.Back.EngagementService.Domain.Aggregates.VoiceLikes;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Repositories;

internal sealed class VoiceLikeRepository(EngagementDbContext db) : IVoiceLikeRepository
{
    public async Task<IReadOnlyList<VoiceLike>> ListAsync(Guid userId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken) =>
        await db.Set<VoiceLike>().AsNoTracking()
            .Where(like => like.UserId == userId && voiceIds.Contains(like.VoiceId))
            .OrderByDescending(like => like.CreatedAt).ThenBy(like => like.VoiceId)
            .ToListAsync(cancellationToken);

    public async Task SetAsync(Guid userId, Guid voiceId, bool liked, CancellationToken cancellationToken)
    {
        if (liked)
        {
            var createdAt = DateTimeOffset.UtcNow;
            // One atomic statement also makes concurrent/retried POSTs idempotent.
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"INSERT INTO voice_likes (\"UserId\", \"VoiceId\", \"CreatedAt\") VALUES ({userId}, {voiceId}, {createdAt}) ON CONFLICT (\"UserId\", \"VoiceId\") DO NOTHING",
                cancellationToken);
        }
        else
        {
            await db.Set<VoiceLike>().Where(like => like.UserId == userId && like.VoiceId == voiceId)
                .ExecuteDeleteAsync(cancellationToken);
        }
    }
}
