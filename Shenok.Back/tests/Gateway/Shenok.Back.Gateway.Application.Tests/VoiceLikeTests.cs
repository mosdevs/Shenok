using Shenok.Back.Application.Abstractions.Exceptions;
using Shenok.Back.Gateway.Application.Common.Interfaces;
using Shenok.Back.Gateway.Application.VoiceLikes;

namespace Shenok.Back.Gateway.Application.Tests;

public sealed class VoiceLikeTests
{
    [Theory]
    [InlineData(false, false, true)]
    [InlineData(true, false, false)]
    [InlineData(false, true, false)]
    public async Task Accessible_episode_can_be_liked(bool owner, bool admin, bool unlocked)
    {
        var user = Guid.NewGuid();
        var content = Catalog(owner ? user : Guid.NewGuid());
        var engagement = new FakeEngagement { Unlocked = unlocked };
        var voice = content.Voice!.VoiceId;
        await new SetVoiceLikeUseCase(content, engagement).ExecuteAsync(new(user, voice, true, admin), default);
        Assert.Equal((user, voice, true), Assert.Single(engagement.VoiceLikeChanges));
        Assert.Equal(owner || admin ? 0 : 1, engagement.CanPlayPages.Count);
    }

    [Fact]
    public async Task Locked_episode_does_not_write_a_like()
    {
        var content = Catalog(Guid.NewGuid());
        var engagement = new FakeEngagement();
        await Assert.ThrowsAsync<ForbiddenException>(() => new SetVoiceLikeUseCase(content, engagement)
            .ExecuteAsync(new(Guid.NewGuid(), content.Voice!.VoiceId, true, false), default));
        Assert.Empty(engagement.VoiceLikeChanges);
    }

    [Fact]
    public async Task Missing_or_detached_episode_does_not_write_a_like()
    {
        var content = Catalog(Guid.NewGuid());
        var engagement = new FakeEngagement { Unlocked = true };
        var useCase = new SetVoiceLikeUseCase(content, engagement);
        await Assert.ThrowsAsync<NotFoundException>(() => useCase.ExecuteAsync(new(Guid.NewGuid(), Guid.NewGuid(), true, false), default));
        content.Page = content.Page! with { Voices = [] };
        await Assert.ThrowsAsync<NotFoundException>(() => useCase.ExecuteAsync(new(Guid.NewGuid(), content.Voice!.VoiceId, true, false), default));
        Assert.Empty(engagement.VoiceLikeChanges);
    }

    [Fact]
    public async Task Removal_does_not_require_deleted_content_to_exist()
    {
        var content = new FakeContent();
        var engagement = new FakeEngagement();
        var user = Guid.NewGuid();
        var voice = Guid.NewGuid();
        await new SetVoiceLikeUseCase(content, engagement).ExecuteAsync(new(user, voice, false, false), default);
        Assert.Equal((user, voice, false), Assert.Single(engagement.VoiceLikeChanges));
        Assert.Empty(content.Voices);
    }

    [Theory]
    [InlineData("Archived")]
    [InlineData("Draft")]
    public async Task Unpublished_episode_cannot_be_liked_by_a_listener_even_if_previously_unlocked(string status)
    {
        var content = Catalog(Guid.NewGuid());
        content.Page = content.Page! with { Status = status };
        var engagement = new FakeEngagement { Unlocked = true };
        await Assert.ThrowsAsync<NotFoundException>(() => new SetVoiceLikeUseCase(content, engagement)
            .ExecuteAsync(new(Guid.NewGuid(), content.Voice!.VoiceId, true, false), default));
        Assert.Empty(engagement.VoiceLikeChanges);
    }

    [Fact]
    public async Task Read_returns_only_requested_episode_likes_in_the_public_envelope()
    {
        var engagement = new FakeEngagement();
        var wanted = new VoiceLikeItem(Guid.NewGuid(), DateTimeOffset.UtcNow);
        engagement.VoiceLikes.AddRange([wanted, new(Guid.NewGuid(), DateTimeOffset.UtcNow)]);
        var response = await new GetVoiceLikesUseCase(engagement).ExecuteAsync(new(Guid.NewGuid(), [wanted.VoiceId]), default);
        Assert.Equal(wanted, Assert.Single(response.Items));
    }

    private static FakeContent Catalog(Guid owner)
    {
        var page = Guid.NewGuid();
        var voice = Guid.NewGuid();
        return new FakeContent
        {
            Voice = new(voice, page, "قسمت آزمایشی", 10, "Ready"),
            Page = new(page, owner, "پادکست", null, 0, [new(voice, "قسمت آزمایشی", 10, "Ready")], "Published")
        };
    }
}
