using System.Net;

namespace Shenok.Back.EngagementService.Api.Tests;

[Collection("Engagement API")]
public sealed class VoiceLikeRouteTests(EngagementApiFixture api)
{
    [Fact]
    public async Task Repeated_like_and_unlike_are_idempotent_and_isolated_by_caller()
    {
        var user = Guid.NewGuid();
        var other = Guid.NewGuid();
        var voice = Guid.NewGuid();
        foreach (var caller in new[] { user, user, other })
        {
            using var liked = await api.SendAsync(HttpMethod.Post, $"/voices/{voice:D}/like", userId: caller);
            Assert.Equal(HttpStatusCode.NoContent, liked.StatusCode);
        }
        using var first = await api.SendAsync(HttpMethod.Get, $"/voice-likes?voiceIds={voice:D}", userId: user);
        var item = Assert.Single((await ApiJson.ReadAsync(first)).EnumerateArray());
        Assert.Equal(voice, item.GetProperty("voiceId").GetGuid());
        Assert.True(item.GetProperty("createdAt").GetDateTimeOffset() <= DateTimeOffset.UtcNow);
        foreach (var iteration in new[] { 1, 2 })
        {
            using var unlike = await api.SendAsync(HttpMethod.Delete, $"/voices/{voice:D}/like", userId: user);
            Assert.Equal(HttpStatusCode.NoContent, unlike.StatusCode);
        }
        using var empty = await api.SendAsync(HttpMethod.Get, $"/voice-likes?voiceIds={voice:D}", userId: user);
        Assert.Empty((await ApiJson.ReadAsync(empty)).EnumerateArray());
        using var retained = await api.SendAsync(HttpMethod.Get, $"/voice-likes?voiceIds={voice:D}", userId: other);
        Assert.Single((await ApiJson.ReadAsync(retained)).EnumerateArray());
    }

    [Theory]
    [InlineData("not-an-id")]
    [InlineData("00000000-0000-0000-0000-000000000000")]
    public async Task Invalid_identifiers_are_validation_errors(string id)
    {
        using var response = await api.SendAsync(HttpMethod.Get, "/voice-likes?voiceIds=" + id, userId: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Likes_require_internal_authentication_and_a_caller()
    {
        using var external = await api.SendAsync(HttpMethod.Get, "/voice-likes", apiKey: false, userId: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Unauthorized, external.StatusCode);
        using var anonymous = await api.SendAsync(HttpMethod.Get, "/voice-likes");
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
    }
}
