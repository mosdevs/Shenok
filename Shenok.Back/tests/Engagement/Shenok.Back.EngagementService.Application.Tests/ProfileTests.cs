using Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserBadges;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserListeningStats;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetWeeklyListeningGoal;
using Shenok.Back.EngagementService.Domain.Aggregates.ListeningRecords;
using Shenok.Back.EngagementService.Domain.Aggregates.PlaySessions;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Tests;

public sealed class ProfileTests
{
    [Fact]
    public async Task Stats_with_nothing_played_returns_zeros()
    {
        var memory = new EngagementMemory();
        var userId = UserId.From(Guid.NewGuid());
        var useCase = new GetUserListeningStatsUseCase(new FakeListening(memory), new FakeSessions(memory));

        var response = await useCase.ExecuteAsync(new GetUserListeningStatsRequest(userId.Value), CancellationToken.None);

        Assert.Equal(0, response.TotalPlays);
        Assert.Equal(0, response.TotalListeningSeconds);
        Assert.Equal(0, response.CompletedVoices);
        Assert.Null(response.LastPlayedAt);
    }

    [Fact]
    public async Task Stats_aggregates_plays_positions_and_completions()
    {
        var memory = new EngagementMemory();
        var userId = UserId.From(Guid.NewGuid());
        var voice1 = VoiceId.From(Guid.NewGuid());
        var voice2 = VoiceId.From(Guid.NewGuid());

        var record1 = ListeningRecord.Start(userId, voice1);
        record1.ReportProgress(PlaybackPosition.From(120), completed: true, isSeek: false);
        var record2 = ListeningRecord.Start(userId, voice2);
        record2.ReportProgress(PlaybackPosition.From(30), completed: false, isSeek: false);

        memory.Seed(record1);
        memory.Seed(record2);

        var session = PlaySession.Open(PlaySessionId.From("play-1"), userId, VoiceId.From(Guid.NewGuid()));
        session.AcceptFirstReport();
        memory.Seed(session);

        var useCase = new GetUserListeningStatsUseCase(new FakeListening(memory), new FakeSessions(memory));
        var response = await useCase.ExecuteAsync(new GetUserListeningStatsRequest(userId.Value), CancellationToken.None);

        Assert.Equal(1, response.TotalPlays);
        Assert.Equal(150, response.TotalListeningSeconds);
        Assert.Equal(1, response.CompletedVoices);
        Assert.NotNull(response.LastPlayedAt);
    }

    [Fact]
    public async Task Uncounted_sessions_do_not_count_as_plays()
    {
        var memory = new EngagementMemory();
        var userId = UserId.From(Guid.NewGuid());

        var session = PlaySession.Open(PlaySessionId.From("play-1"), userId, VoiceId.From(Guid.NewGuid()));
        memory.Seed(session);

        var useCase = new GetUserListeningStatsUseCase(new FakeListening(memory), new FakeSessions(memory));
        var response = await useCase.ExecuteAsync(new GetUserListeningStatsRequest(userId.Value), CancellationToken.None);

        Assert.Equal(0, response.TotalPlays);
    }

    [Fact]
    public async Task Badges_first_play_and_thresholds()
    {
        var memory = new EngagementMemory();
        var userId = UserId.From(Guid.NewGuid());
        var voice = VoiceId.From(Guid.NewGuid());

        var record = ListeningRecord.Start(userId, voice);
        record.ReportProgress(PlaybackPosition.From(100), completed: false, isSeek: false);
        memory.Seed(record);

        var session = PlaySession.Open(PlaySessionId.From("play-1"), userId, voice);
        session.AcceptFirstReport();
        memory.Seed(session);

        var stats = new GetUserListeningStatsUseCase(new FakeListening(memory), new FakeSessions(memory));
        var badges = new GetUserBadgesUseCase(stats, new FakeRelationships(memory));
        var response = await badges.ExecuteAsync(new GetUserBadgesRequest(userId.Value), CancellationToken.None);

        var byId = response.Badges.ToDictionary(b => b.BadgeId);
        Assert.True(byId["first_play"].IsEarned);
        Assert.Equal(1, byId["first_play"].Progress);
        Assert.Equal(1, byId["first_play"].Target);
        Assert.NotNull(byId["first_play"].EarnedAt);

        Assert.False(byId["dedicated_listener"].IsEarned);
        Assert.Equal(100, byId["dedicated_listener"].Progress);
        Assert.Equal(60 * 60, byId["dedicated_listener"].Target);

        Assert.False(byId["completionist"].IsEarned);
        Assert.Equal(0, byId["completionist"].Progress);
    }

    [Fact]
    public async Task Badges_super_fan_counts_followed_pages()
    {
        var memory = new EngagementMemory();
        var userId = UserId.From(Guid.NewGuid());

        var rel1 = UserPageRelationship.Start(userId, PageId.From(Guid.NewGuid()));
        rel1.Follow();
        var rel2 = UserPageRelationship.Start(userId, PageId.From(Guid.NewGuid()));
        rel2.Follow();
        memory.Seed(rel1);
        memory.Seed(rel2);

        var stats = new GetUserListeningStatsUseCase(new FakeListening(memory), new FakeSessions(memory));
        var badges = new GetUserBadgesUseCase(stats, new FakeRelationships(memory));
        var response = await badges.ExecuteAsync(new GetUserBadgesRequest(userId.Value), CancellationToken.None);

        var byId = response.Badges.ToDictionary(b => b.BadgeId);
        Assert.False(byId["super_fan"].IsEarned);
        Assert.Equal(2, byId["super_fan"].Progress);
        Assert.Equal(3, byId["super_fan"].Target);
    }

    [Fact]
    public async Task Weekly_goal_with_no_listening_is_not_met()
    {
        var memory = new EngagementMemory();
        var userId = UserId.From(Guid.NewGuid());
        var useCase = new GetWeeklyListeningGoalUseCase(new FakeListening(memory));

        var response = await useCase.ExecuteAsync(new GetWeeklyListeningGoalRequest(userId.Value), CancellationToken.None);

        Assert.Equal(DateOnly.FromDateTime(DateTime.UtcNow.Date).AddDays(-((int)DateTime.UtcNow.DayOfWeek + 6) % 7), response.WeekStart);
        Assert.Equal(GetWeeklyListeningGoalUseCase.DefaultTargetSeconds, response.TargetSeconds);
        Assert.Equal(0, response.ListenedSeconds);
        Assert.False(response.IsMet);
    }

    [Fact]
    public async Task Weekly_goal_counts_this_weeks_positions()
    {
        var memory = new EngagementMemory();
        var userId = UserId.From(Guid.NewGuid());
        var voice = VoiceId.From(Guid.NewGuid());

        var record = ListeningRecord.Start(userId, voice);
        record.ReportProgress(PlaybackPosition.From(1800), completed: false, isSeek: false);
        memory.Seed(record);

        var useCase = new GetWeeklyListeningGoalUseCase(new FakeListening(memory));
        var response = await useCase.ExecuteAsync(new GetWeeklyListeningGoalRequest(userId.Value), CancellationToken.None);

        Assert.Equal(1800, response.ListenedSeconds);
        Assert.False(response.IsMet);
    }

    [Fact]
    public void Stats_validator_rejects_empty_user_id()
    {
        var validator = new GetUserListeningStatsValidator();
        var result = validator.Validate(new GetUserListeningStatsRequest(Guid.Empty));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void Badges_validator_rejects_empty_user_id()
    {
        var validator = new GetUserBadgesValidator();
        var result = validator.Validate(new GetUserBadgesRequest(Guid.Empty));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void Weekly_goal_validator_rejects_empty_user_id()
    {
        var validator = new GetWeeklyListeningGoalValidator();
        var result = validator.Validate(new GetWeeklyListeningGoalRequest(Guid.Empty));
        Assert.False(result.IsValid);
    }
}
