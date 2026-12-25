using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Domain.Aggregates.ListeningRecords;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Aggregates.PlaySessions;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserListeningStats;

public sealed record GetUserListeningStatsRequest(Guid UserId);

/// <summary>
/// Aggregated listening statistics for one user.
/// <see cref="TotalListeningSeconds"/> is the sum of stored playback positions per voice.
/// Engagement does not know voice durations (they live in Content), so this is the
/// best available proxy for time spent listening.
/// </summary>
public sealed record UserListeningStatsResponse(
    int TotalPlays,
    int TotalListeningSeconds,
    int CompletedVoices,
    DateTimeOffset? LastPlayedAt);

public sealed class GetUserListeningStatsValidator : AbstractValidator<GetUserListeningStatsRequest>
{
    public GetUserListeningStatsValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
    }
}

public sealed class GetUserListeningStatsUseCase(
    IListeningRecordRepository listeningRecords,
    IPlaySessionRepository playSessions) : IUseCase<GetUserListeningStatsRequest, UserListeningStatsResponse>
{
    public async Task<UserListeningStatsResponse> ExecuteAsync(
        GetUserListeningStatsRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var userId = UserId.From(request.UserId);
        var records = await listeningRecords.ListByUserAsync(userId, cancellationToken);
        var totalPlays = await playSessions.CountByUserAsync(userId, cancellationToken);

        var totalListeningSeconds = records.Sum(record => record.Position.Value);
        var completedVoices = records.Count(record => record.IsCompleted);
        var lastPlayedAt = records
            .Where(record => record.LastPlayedAt is not null)
            .MaxBy(record => record.LastPlayedAt)?
            .LastPlayedAt;

        return new(
            totalPlays,
            totalListeningSeconds,
            completedVoices,
            lastPlayedAt is null ? null : new DateTimeOffset(lastPlayedAt.Value, TimeSpan.Zero));
    }
}
