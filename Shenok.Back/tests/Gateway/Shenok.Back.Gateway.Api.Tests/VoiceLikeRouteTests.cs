using System.Net;
using System.Net.Http.Json;
using Shenok.Back.Api.Shared.Security;

namespace Shenok.Back.Gateway.Api.Tests;

[Collection("Gateway API")]
public sealed class VoiceLikeRouteTests(GatewayApiFixture api)
{
    [Fact]
    public async Task Read_returns_an_items_envelope_and_uses_the_token_caller()
    {
        var user = Guid.NewGuid();
        var voice = Guid.NewGuid();
        var createdAt = DateTimeOffset.UtcNow;
        try
        {
            api.Engagement.Handle = _ => Json(new[] { new { voiceId = voice, createdAt } });
            using var response = await api.SendAsync(HttpMethod.Get, $"/voice-likes?voiceIds={voice:D},{voice:D}&userId={Guid.NewGuid():D}",
                bearer: TestTokens.Create(user));
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var item = Assert.Single((await ApiJson.ReadAsync(response)).GetProperty("items").EnumerateArray());
            Assert.Equal(voice, item.GetProperty("voiceId").GetGuid());
            Assert.Equal(createdAt, item.GetProperty("createdAt").GetDateTimeOffset());
            Assert.Equal($"/voice-likes?voiceIds={voice:D}", api.Engagement.History[^1].Target);
            Assert.Equal(user.ToString("D"), Assert.Single(api.Engagement.Headers[InternalCaller.UserIdHeader]));
        }
        finally { api.Engagement.Handle = null; }
    }

    [Fact]
    public async Task Like_checks_real_content_access_then_returns_no_content()
    {
        var user = Guid.NewGuid();
        var voice = Guid.NewGuid();
        var page = Guid.NewGuid();
        try
        {
            api.Content.Handle = request => request.RequestUri?.AbsolutePath == $"/internal/voices/{voice:D}"
                ? Json(new { voiceId = voice, pageId = page, title = "قسمت", durationSeconds = 10, packagingStatus = "Ready" })
                : Json(new { pageId = page, ownerId = Guid.NewGuid(), title = "پادکست", status = "Published", voices = new[] { new { voiceId = voice, title = "قسمت" } } });
            api.Engagement.Handle = request => request.RequestUri?.AbsolutePath == "/internal/can-play"
                ? Json(new { canPlay = true }) : new HttpResponseMessage(HttpStatusCode.NoContent);
            using var response = await api.SendAsync(HttpMethod.Post, $"/voices/{voice:D}/like", bearer: TestTokens.Create(user));
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.Equal(string.Empty, await response.Content.ReadAsStringAsync());
            Assert.Equal($"/voices/{voice:D}/like", api.Engagement.History[^1].Target);
            Assert.Equal(HttpMethod.Post, api.Engagement.History[^1].Method);
            Assert.Equal(user.ToString("D"), Assert.Single(api.Engagement.Headers[InternalCaller.UserIdHeader]));
        }
        finally { api.Content.Handle = null; api.Engagement.Handle = null; }
    }

    [Fact]
    public async Task Locked_or_missing_episode_never_reaches_a_like_write()
    {
        var voice = Guid.NewGuid();
        var page = Guid.NewGuid();
        try
        {
            api.Content.Handle = request => request.RequestUri?.AbsolutePath == $"/internal/voices/{voice:D}"
                ? Json(new { voiceId = voice, pageId = page, title = "قسمت" })
                : Json(new { pageId = page, ownerId = Guid.NewGuid(), title = "پادکست", status = "Published", voices = new[] { new { voiceId = voice, title = "قسمت" } } });
            api.Engagement.Handle = _ => Json(new { canPlay = false });
            var before = api.Engagement.History.Count;
            using var locked = await api.SendAsync(HttpMethod.Post, $"/voices/{voice:D}/like", bearer: TestTokens.Create(Guid.NewGuid()));
            Assert.Equal(HttpStatusCode.Forbidden, locked.StatusCode);
            Assert.DoesNotContain(api.Engagement.History.Skip(before), call => call.Target.EndsWith("/like", StringComparison.Ordinal));
            api.Content.Handle = _ => new HttpResponseMessage(HttpStatusCode.NotFound);
            using var missing = await api.SendAsync(HttpMethod.Post, $"/voices/{voice:D}/like", bearer: TestTokens.Create(Guid.NewGuid()));
            Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
            Assert.DoesNotContain(api.Engagement.History.Skip(before), call => call.Target.EndsWith("/like", StringComparison.Ordinal));
        }
        finally { api.Content.Handle = null; api.Engagement.Handle = null; }
    }

    [Fact]
    public async Task Unlike_can_remove_a_stale_like_without_looking_up_content()
    {
        var voice = Guid.NewGuid();
        var before = api.Content.History.Count;
        try
        {
            api.Engagement.Handle = _ => new HttpResponseMessage(HttpStatusCode.NoContent);
            using var response = await api.SendAsync(HttpMethod.Delete, $"/voices/{voice:D}/like", bearer: TestTokens.Create(Guid.NewGuid()));
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.Equal(before, api.Content.History.Count);
            Assert.Equal(HttpMethod.Delete, api.Engagement.History[^1].Method);
        }
        finally { api.Engagement.Handle = null; }
    }

    [Theory]
    [InlineData("invalid")]
    [InlineData("00000000-0000-0000-0000-000000000000")]
    public async Task Invalid_query_ids_are_rejected_before_calling_engagement(string id)
    {
        var before = api.Engagement.History.Count;
        using var response = await api.SendAsync(HttpMethod.Get, "/voice-likes?voiceIds=" + id, bearer: TestTokens.Create(Guid.NewGuid()));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(before, api.Engagement.History.Count);
    }

    [Fact]
    public async Task Likes_require_a_verified_bearer_and_bound_the_query()
    {
        using var anonymous = await api.SendAsync(HttpMethod.Get, "/voice-likes");
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        using var unverified = await api.SendAsync(HttpMethod.Get, "/voice-likes", bearer: TestTokens.Create(Guid.NewGuid(), verified: "false"));
        Assert.Equal(HttpStatusCode.Forbidden, unverified.StatusCode);
        var ids = string.Join(',', Enumerable.Range(0, 101).Select(_ => Guid.NewGuid()));
        using var oversized = await api.SendAsync(HttpMethod.Get, "/voice-likes?voiceIds=" + ids, bearer: TestTokens.Create(Guid.NewGuid()));
        Assert.Equal(HttpStatusCode.BadRequest, oversized.StatusCode);
    }

    private static HttpResponseMessage Json(object body) => new(HttpStatusCode.OK) { Content = JsonContent.Create(body) };
}
