using System.Net;

namespace Shenok.Back.EngagementService.Api.Tests;

[Collection("Engagement API")]
public sealed class LibraryContractTests(EngagementApiFixture api)
{
    [Fact]
    public async Task Playlist_lifecycle_serializes_ids_as_guid_strings_for_the_gateway()
    {
        var userId = Guid.NewGuid();
        var firstVoice = Guid.NewGuid();
        var secondVoice = Guid.NewGuid();
        using var created = await api.SendAsync(HttpMethod.Post, "/playlists",
            new { name = "شنیدنی‌های من", voiceIds = new[] { firstVoice } }, userId: userId);
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        var id = (await ApiJson.ReadAsync(created)).GetProperty("playlistId").GetGuid();
        Assert.NotEqual(Guid.Empty, id);

        using var list = await api.SendAsync(HttpMethod.Get, "/playlists", userId: userId);
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        var summary = Assert.Single((await ApiJson.ReadAsync(list)).EnumerateArray());
        Assert.Equal(id, summary.GetProperty("id").GetGuid());
        Assert.Equal(1, summary.GetProperty("voiceCount").GetInt32());

        using var renamed = await api.SendAsync(HttpMethod.Put, $"/playlists/{id:D}",
            new { name = "نام تازه" }, userId: userId);
        Assert.Equal(HttpStatusCode.OK, renamed.StatusCode);
        using var replaced = await api.SendAsync(HttpMethod.Put, $"/playlists/{id:D}/voices",
            new { voiceIds = new[] { secondVoice, firstVoice } }, userId: userId);
        Assert.Equal(HttpStatusCode.OK, replaced.StatusCode);

        using var detail = await api.SendAsync(HttpMethod.Get, $"/playlists/{id:D}", userId: userId);
        Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
        var body = await ApiJson.ReadAsync(detail);
        Assert.Equal(id, body.GetProperty("id").GetGuid());
        Assert.Equal("نام تازه", body.GetProperty("name").GetString());
        Assert.Equal(new[] { secondVoice, firstVoice }, body.GetProperty("voiceIds").EnumerateArray().Select(value => value.GetGuid()));

        using var otherUser = await api.SendAsync(HttpMethod.Get, "/playlists", userId: Guid.NewGuid());
        Assert.Empty((await ApiJson.ReadAsync(otherUser)).EnumerateArray());
        using var inaccessible = await api.SendAsync(HttpMethod.Get, $"/playlists/{id:D}", userId: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.NotFound, inaccessible.StatusCode);
        using var deleted = await api.SendAsync(HttpMethod.Delete, $"/playlists/{id:D}", userId: userId);
        Assert.Equal(HttpStatusCode.OK, deleted.StatusCode);
        using var missingAfterDelete = await api.SendAsync(HttpMethod.Get, $"/playlists/{id:D}", userId: userId);
        Assert.Equal(HttpStatusCode.NotFound, missingAfterDelete.StatusCode);
        Assert.Equal("فهرست شنیدنی پیدا نشد.", (await ApiJson.ReadAsync(missingAfterDelete)).GetProperty("detail").GetString());
        using var empty = await api.SendAsync(HttpMethod.Get, "/playlists", userId: userId);
        Assert.Empty((await ApiJson.ReadAsync(empty)).EnumerateArray());
    }

    [Fact]
    public async Task Missing_playlist_returns_not_found_instead_of_an_empty_success_body()
    {
        using var missing = await api.SendAsync(HttpMethod.Get, $"/playlists/{Guid.NewGuid():D}", userId: Guid.NewGuid());
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        var problem = await ApiJson.ReadAsync(missing);
        ApiJson.AssertProblem(missing, problem, HttpStatusCode.NotFound, "https://shenok.dev/problems/not-found");
        Assert.Equal("فهرست شنیدنی پیدا نشد.", problem.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Download_request_list_and_completion_serialize_the_same_guid_string()
    {
        var userId = Guid.NewGuid();
        var voiceId = Guid.NewGuid();
        using var requested = await api.SendAsync(HttpMethod.Post, "/downloads", new { voiceId }, userId: userId);
        Assert.Equal(HttpStatusCode.OK, requested.StatusCode);
        var body = await ApiJson.ReadAsync(requested);
        var id = body.GetProperty("id").GetGuid();
        Assert.NotEqual(Guid.Empty, id);
        Assert.Equal(voiceId, body.GetProperty("voiceId").GetGuid());

        using var list = await api.SendAsync(HttpMethod.Get, "/downloads", userId: userId);
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        Assert.Equal(id, Assert.Single((await ApiJson.ReadAsync(list)).EnumerateArray()).GetProperty("id").GetGuid());

        using var completed = await api.SendAsync(HttpMethod.Post, $"/downloads/{voiceId:D}/complete", userId: userId);
        Assert.Equal(HttpStatusCode.OK, completed.StatusCode);
        var completedBody = await ApiJson.ReadAsync(completed);
        Assert.Equal(id, completedBody.GetProperty("id").GetGuid());
        Assert.Equal("Completed", completedBody.GetProperty("status").GetString());
    }
}
