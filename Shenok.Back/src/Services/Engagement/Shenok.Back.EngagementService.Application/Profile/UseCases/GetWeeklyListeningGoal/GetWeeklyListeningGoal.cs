using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Domain.Aggregates.ListeningRecords;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Profile.UseCases.GetWeeklyListeningGoal;

public sealed record GetWeeklyListeningGoalRequest(Guid UserId);

public sealed record WeeklyListeningGoalResponse(
    DateOnly WeekStart,
    int TargetSeconds,
    int ListenedSeconds,
    bool IsMet);

public sealed class GetWeeklyListeningGoalValidator : AbstractValidator<GetWeeklyListeningGoalRequest>
{
    public GetWeeklyListeningGoalValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
    }
}

/// <summary>
/// Weekly listening goal: a fixed target of listening seconds per calendar week (Monday to Sunday, UTC).
/// Progress uses the stored playback positions whose <see cref="ListeningRecord.LastPlayedAt"/> falls
/// inside the current week — Engagement has no per-session timestamps, so this is the best available
/// approximation rather than an exact measure.
/// </summary>
public sealed class GetWeeklyListeningGoalUseCase(
    IListeningRecordRepository listeningRecords) : IUseCase<GetWeeklyListeningGoalRequest, WeeklyListeningGoalResponse>
{
    public const int DefaultTargetSeconds = 60 * 60 * 5; // 5 hours

    public async Task<WeeklyListeningGoalResponse> ExecuteAsync(
        GetWeeklyListeningGoalRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var userId = UserId.From(request.UserId);
        var records = await listeningRecords.ListByUserAsync(userId, cancellationToken);

        var weekStart = WeekStart(DateTimeOffset.UtcNow);
        var weekStartInstant = new DateTimeOffset(weekStart.Year, weekStart.Month, weekStart.Day, 0, 0, 0, TimeSpan.Zero);
        var weekEnd = weekStartInstant.AddDays(7);

        var listenedSeconds = records
            .Select(record => new
            {
                Position = record.Position.Value,
                Played = record.LastPlayedAt is DateTime played ? new DateTimeOffset(played, TimeSpan.Zero) : (DateTimeOffset?)null
            })
            .Where(item => item.Played is { } playedAt && playedAt >= weekStartInstant && playedAt < weekEnd)
            .Sum(item => item.Position);

        return new(
            weekStart,
            DefaultTargetSeconds,
            listenedSeconds,
            listenedSeconds >= DefaultTargetSeconds);
    }

    private static DateOnly WeekStart(DateTimeOffset now)
    {
        var day = now.Date;
        var offset = ((int)day.DayOfWeek + 6) % 7; // Monday = 0
        return DateOnly.FromDateTime(day.AddDays(-offset));
    }
}
