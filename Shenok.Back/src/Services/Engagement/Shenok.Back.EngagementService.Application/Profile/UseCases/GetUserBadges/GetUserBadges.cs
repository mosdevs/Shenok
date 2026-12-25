using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserListeningStats;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserBadges;

public sealed record GetUserBadgesRequest(Guid UserId);

public sealed record UserBadgeResponse(
    string BadgeId,
    string Name,
    string Description,
    bool IsEarned,
    int Progress,
    int Target,
    DateTimeOffset? EarnedAt);

public sealed record GetUserBadgesResponse(IReadOnlyList<UserBadgeResponse> Badges);

public sealed class GetUserBadgesValidator : AbstractValidator<GetUserBadgesRequest>
{
    public GetUserBadgesValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
    }
}

public sealed class GetUserBadgesUseCase(
    GetUserListeningStatsUseCase listeningStats,
    IUserPageRelationshipRepository relationships) : IUseCase<GetUserBadgesRequest, GetUserBadgesResponse>
{
    private const int FirstPlayTarget = 1;
    private const int DedicatedTargetSeconds = 60 * 60; // 1 hour
    private const int CompletionistTarget = 5;
    private const int SuperFanTarget = 3;

    public async Task<GetUserBadgesResponse> ExecuteAsync(
        GetUserBadgesRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var stats = await listeningStats.ExecuteAsync(new GetUserListeningStatsRequest(request.UserId), cancellationToken);
        var now = DateTimeOffset.UtcNow;
        var weekStart = WeekStart(now);
        var inThisWeek = stats.LastPlayedAt is { } played && played >= weekStart && played < weekStart.AddDays(7);

        var followed = await relationships.GetFollowedByUserAsync(UserId.From(request.UserId), 1000, 0, cancellationToken);
        var followedCount = followed.Count;
        var lastFollowedAt = followed
            .Where(r => r.FollowedAt != default)
            .Max(r => r.FollowedAt);

        var badges = new List<UserBadgeResponse>
        {
            Badge(
                "first_play",
                "First play",
                "Play your first voice.",
                FirstPlayTarget,
                Math.Min(stats.TotalPlays, FirstPlayTarget),
                stats.TotalPlays >= FirstPlayTarget,
                stats.LastPlayedAt),
            Badge(
                "weekly_listener",
                "Weekly listener",
                "Listen at least once this week.",
                1,
                inThisWeek ? 1 : 0,
                inThisWeek,
                stats.LastPlayedAt),
            Badge(
                "dedicated_listener",
                "Dedicated listener",
                $"Listen for {DedicatedTargetSeconds / 60} minutes in total.",
                DedicatedTargetSeconds,
                Math.Min(stats.TotalListeningSeconds, DedicatedTargetSeconds),
                stats.TotalListeningSeconds >= DedicatedTargetSeconds,
                stats.LastPlayedAt),
            Badge(
                "completionist",
                "Completionist",
                $"Finish {CompletionistTarget} voices.",
                CompletionistTarget,
                Math.Min(stats.CompletedVoices, CompletionistTarget),
                stats.CompletedVoices >= CompletionistTarget,
                stats.LastPlayedAt),
            Badge(
                "super_fan",
                "Super fan",
                $"Follow {SuperFanTarget} pages.",
                SuperFanTarget,
                Math.Min(followedCount, SuperFanTarget),
                followedCount >= SuperFanTarget,
                lastFollowedAt),
        };

        return new GetUserBadgesResponse(badges);

        static UserBadgeResponse Badge(
            string id,
            string name,
            string description,
            int target,
            int progress,
            bool isEarned,
            DateTimeOffset? earnedAt) =>
            new(id, name, description, isEarned, progress, target, isEarned ? earnedAt : null);

        static DateTimeOffset WeekStart(DateTimeOffset now)
        {
            var day = now.Date;
            var offset = ((int)day.DayOfWeek + 6) % 7; // Monday = 0
            var monday = day.AddDays(-offset);
            return new DateTimeOffset(monday.Year, monday.Month, monday.Day, 0, 0, 0, TimeSpan.Zero);
        }
    }
}
