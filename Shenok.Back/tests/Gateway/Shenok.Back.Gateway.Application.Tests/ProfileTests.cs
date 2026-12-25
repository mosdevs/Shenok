using Shenok.Back.Gateway.Application.Common.Interfaces;
using Shenok.Back.Gateway.Application.Profile.UseCases.GetUserBadges;
using Shenok.Back.Gateway.Application.Profile.UseCases.GetUserListeningStats;
using Shenok.Back.Gateway.Application.Profile.UseCases.GetWeeklyListeningGoal;

namespace Shenok.Back.Gateway.Application.Tests;

public sealed class ProfileTests
{
    [Fact]
    public async Task Stats_delegates_to_engagement()
    {
        var engagement = new FakeEngagement
        {
            StatsResult = new UserListeningStats(7, 3_600, 2, DateTimeOffset.UtcNow)
        };
        var userId = Guid.NewGuid();

        var response = await new GetUserListeningStatsUseCase(engagement)
            .ExecuteAsync(new GetUserListeningStatsRequest(userId), CancellationToken.None);

        Assert.Equal([userId], engagement.StatsQueries);
        Assert.Equal(7, response.TotalPlays);
        Assert.Equal(3_600, response.TotalListeningSeconds);
        Assert.Equal(2, response.CompletedVoices);
        Assert.NotNull(response.LastPlayedAt);
    }

    [Fact]
    public async Task Stats_uses_default_when_fake_returns_none()
    {
        var engagement = new FakeEngagement();
        var response = await new GetUserListeningStatsUseCase(engagement)
            .ExecuteAsync(new GetUserListeningStatsRequest(Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(0, response.TotalPlays);
        Assert.Null(response.LastPlayedAt);
    }

    [Fact]
    public async Task Badges_delegate_to_engagement()
    {
        var engagement = new FakeEngagement
        {
            StatsResult = new UserListeningStats(0, 0, 0, null)
        };
        engagement.BadgesResult.Add(
            new UserBadge("first_play", "First play", "Play your first voice.", true, 1, 1, DateTimeOffset.UtcNow));
        engagement.BadgesResult.Add(
            new UserBadge("dedicated_listener", "Dedicated listener", "Listen for 60 minutes in total.", false, 100, 60 * 60, null));
        var userId = Guid.NewGuid();

        var response = await new GetUserBadgesUseCase(engagement)
            .ExecuteAsync(new GetUserBadgesRequest(userId), CancellationToken.None);

        Assert.Equal([userId], engagement.BadgesQueries);
        Assert.Equal(2, response.Count);
        Assert.True(response[0].IsEarned);
        Assert.False(response[1].IsEarned);
    }

    [Fact]
    public async Task Weekly_goal_delegates_to_engagement()
    {
        var engagement = new FakeEngagement
        {
            WeeklyGoalResult = new WeeklyListeningGoal(DateOnly.FromDateTime(DateTime.UtcNow.Date), 18_000, 900, false)
        };
        var userId = Guid.NewGuid();

        var response = await new GetWeeklyListeningGoalUseCase(engagement)
            .ExecuteAsync(new GetWeeklyListeningGoalRequest(userId), CancellationToken.None);

        Assert.Equal([userId], engagement.WeeklyGoalQueries);
        Assert.Equal(900, response.ListenedSeconds);
        Assert.False(response.IsMet);
    }

    [Fact]
    public void Stats_validator_rejects_empty_user_id()
    {
        var result = new GetUserListeningStatsValidator().Validate(new GetUserListeningStatsRequest(Guid.Empty));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void Badges_validator_rejects_empty_user_id()
    {
        var result = new GetUserBadgesValidator().Validate(new GetUserBadgesRequest(Guid.Empty));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void Weekly_goal_validator_rejects_empty_user_id()
    {
        var result = new GetWeeklyListeningGoalValidator().Validate(new GetWeeklyListeningGoalRequest(Guid.Empty));
        Assert.False(result.IsValid);
    }
}
