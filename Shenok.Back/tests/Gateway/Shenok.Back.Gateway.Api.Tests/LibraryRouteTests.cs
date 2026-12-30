using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Shenok.Back.Gateway.Api.Tests;

[Collection("Gateway API")]
public sealed class LibraryRouteTests(GatewayApiFixture api)
{
    private static readonly Guid PlaylistId = Guid.Parse("da68d1a2-e263-44aa-a930-e245c9e20a61");
    private static readonly Guid VoiceId = Guid.Parse("ed77d052-f71c-40e2-9f26-13bd1acf3b72");
    private static readonly Guid SecondVoiceId = Guid.Parse("ea152e67-1240-4b4c-a099-0721a6213713");
    private static readonly Guid DownloadId = Guid.Parse("e2ee6500-3e5e-46c5-8851-4f201c6229f0");
    private static readonly DateTimeOffset CreatedAt = new(2026, 12, 30, 8, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task Playlist_creation_returns_a_guid_string_and_forwards_the_name_and_voice_ids()
    {
        try
        {
            api.Engagement.Handle = request => request.Method == HttpMethod.Post && request.RequestUri?.AbsolutePath == "/playlists"
                ? Json(new { playlistId = PlaylistId }, HttpStatusCode.Created)
                : new HttpResponseMessage(HttpStatusCode.NotFound);

            using var response = await api.SendAsync(HttpMethod.Post, "/playlists", bearer: VerifiedToken(),
                content: JsonContent.Create(new { name = "فهرست من", voiceIds = new[] { VoiceId } }));

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var body = await ApiJson.ReadAsync(response);
            Assert.Equal(PlaylistId, body.GetProperty("playlistId").GetGuid());
            var call = api.Engagement.History[^1];
            Assert.Equal(HttpMethod.Post, call.Method);
            Assert.Equal("/playlists", call.Target);
            using var forwarded = JsonDocument.Parse(call.Body!);
            Assert.Equal("فهرست من", forwarded.RootElement.GetProperty("name").GetString());
            Assert.Equal(new[] { VoiceId }, forwarded.RootElement.GetProperty("voiceIds").EnumerateArray().Select(item => item.GetGuid()));
            Assert.False(forwarded.RootElement.TryGetProperty("userId", out _));
        }
        finally { api.Engagement.Handle = null; }
    }

    [Fact]
    public async Task Playlist_list_and_detail_preserve_guid_strings_and_the_public_envelopes()
    {
        try
        {
            api.Engagement.Handle = request => request.RequestUri?.AbsolutePath switch
            {
                "/playlists" => Json(new[] { new { id = PlaylistId, name = "فهرست من", voiceCount = 2, updatedAt = CreatedAt } }),
                var path when path == $"/playlists/{PlaylistId:D}" => Json(new { id = PlaylistId, name = "فهرست من", voiceIds = new[] { VoiceId, SecondVoiceId }, createdAt = CreatedAt, updatedAt = CreatedAt }),
                _ => new HttpResponseMessage(HttpStatusCode.NotFound)
            };

            using var list = await api.SendAsync(HttpMethod.Get, "/playlists?limit=7&offset=2", bearer: VerifiedToken());
            Assert.Equal(HttpStatusCode.OK, list.StatusCode);
            var listBody = await ApiJson.ReadAsync(list);
            var item = Assert.Single(listBody.GetProperty("items").EnumerateArray());
            Assert.Equal(PlaylistId, item.GetProperty("id").GetGuid());
            Assert.Equal("فهرست من", item.GetProperty("name").GetString());
            Assert.Equal(2, item.GetProperty("voiceCount").GetInt32());
            Assert.Equal(CreatedAt, item.GetProperty("updatedAt").GetDateTimeOffset());
            Assert.Equal($"/playlists?limit=7&offset=2", api.Engagement.History[^1].Target);

            using var detail = await api.SendAsync(HttpMethod.Get, $"/playlists/{PlaylistId:D}", bearer: VerifiedToken());
            Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
            var detailBody = (await ApiJson.ReadAsync(detail)).GetProperty("playlist");
            Assert.Equal(PlaylistId, detailBody.GetProperty("id").GetGuid());
            Assert.Equal("فهرست من", detailBody.GetProperty("name").GetString());
            Assert.Equal(new[] { VoiceId, SecondVoiceId }, detailBody.GetProperty("voiceIds").EnumerateArray().Select(value => value.GetGuid()));
            Assert.Equal(CreatedAt, detailBody.GetProperty("createdAt").GetDateTimeOffset());
            Assert.Equal(CreatedAt, detailBody.GetProperty("updatedAt").GetDateTimeOffset());
        }
        finally { api.Engagement.Handle = null; }
    }

    [Fact]
    public async Task Playlist_rename_and_voice_replacement_forward_put_and_delete_uses_delete()
    {
        try
        {
            api.Engagement.Handle = request => request.Method == HttpMethod.Put || request.Method == HttpMethod.Delete
                ? new HttpResponseMessage(HttpStatusCode.NoContent)
                : new HttpResponseMessage(HttpStatusCode.MethodNotAllowed);

            using var rename = await api.SendAsync(HttpMethod.Put, $"/playlists/{PlaylistId:D}", bearer: VerifiedToken(),
                content: JsonContent.Create(new { name = "نام تازه" }));
            Assert.Equal(HttpStatusCode.OK, rename.StatusCode);
            Assert.Equal(string.Empty, await rename.Content.ReadAsStringAsync());
            var renamed = api.Engagement.History[^1];
            Assert.Equal(HttpMethod.Put, renamed.Method);
            Assert.Equal($"/playlists/{PlaylistId:D}", renamed.Target);
            using var renameBody = JsonDocument.Parse(renamed.Body!);
            Assert.Equal("نام تازه", renameBody.RootElement.GetProperty("name").GetString());

            using var replace = await api.SendAsync(HttpMethod.Put, $"/playlists/{PlaylistId:D}/voices", bearer: VerifiedToken(),
                content: JsonContent.Create(new { voiceIds = new[] { SecondVoiceId, VoiceId } }));
            Assert.Equal(HttpStatusCode.OK, replace.StatusCode);
            Assert.Equal(string.Empty, await replace.Content.ReadAsStringAsync());
            var replaced = api.Engagement.History[^1];
            Assert.Equal(HttpMethod.Put, replaced.Method);
            Assert.Equal($"/playlists/{PlaylistId:D}/voices", replaced.Target);
            using var replaceBody = JsonDocument.Parse(replaced.Body!);
            Assert.Equal(new[] { SecondVoiceId, VoiceId }, replaceBody.RootElement.GetProperty("voiceIds").EnumerateArray().Select(value => value.GetGuid()));

            using var delete = await api.SendAsync(HttpMethod.Delete, $"/playlists/{PlaylistId:D}", bearer: VerifiedToken());
            Assert.Equal(HttpStatusCode.OK, delete.StatusCode);
            Assert.Equal(HttpMethod.Delete, api.Engagement.History[^1].Method);
            Assert.Equal($"/playlists/{PlaylistId:D}", api.Engagement.History[^1].Target);
        }
        finally { api.Engagement.Handle = null; }
    }

    [Fact]
    public async Task Missing_or_deleted_playlist_preserves_not_found_and_its_persian_detail()
    {
        try
        {
            api.Engagement.Handle = _ => Json(
                new { status = 404, detail = "فهرست شنیدنی پیدا نشد." }, HttpStatusCode.NotFound);

            using var response = await api.SendAsync(HttpMethod.Get, $"/playlists/{PlaylistId:D}", bearer: VerifiedToken());
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            var problem = await ApiJson.ReadAsync(response);
            Assert.Equal(404, problem.GetProperty("status").GetInt32());
            Assert.Equal("https://shenok.dev/problems/not-found", problem.GetProperty("type").GetString());
            Assert.Equal("فهرست شنیدنی پیدا نشد.", problem.GetProperty("detail").GetString());
        }
        finally { api.Engagement.Handle = null; }
    }

    [Fact]
    public async Task Download_request_list_and_completion_preserve_guid_ids_and_status()
    {
        var completedAt = CreatedAt.AddMinutes(5);
        try
        {
            api.Engagement.Handle = request => request.RequestUri?.AbsolutePath switch
            {
                "/downloads" when request.Method == HttpMethod.Get => Json(new[] { new { id = DownloadId, voiceId = VoiceId, title = "قسمت", status = "Pending", requestedAt = CreatedAt, completedAt = (DateTimeOffset?)null } }),
                "/downloads" when request.Method == HttpMethod.Post => Json(new { id = DownloadId, voiceId = VoiceId, title = "قسمت", status = "Pending", requestedAt = CreatedAt, completedAt = (DateTimeOffset?)null }),
                var path when path == $"/downloads/{VoiceId:D}/complete" && request.Method == HttpMethod.Post => Json(new { id = DownloadId, voiceId = VoiceId, title = "قسمت", status = "Completed", requestedAt = CreatedAt, completedAt }),
                _ => new HttpResponseMessage(HttpStatusCode.NotFound)
            };

            using var create = await api.SendAsync(HttpMethod.Post, "/downloads", bearer: VerifiedToken(), content: JsonContent.Create(new { voiceId = VoiceId }));
            Assert.Equal(HttpStatusCode.OK, create.StatusCode);
            AssertDownload((await ApiJson.ReadAsync(create)).GetProperty("download"), "Pending", null);
            var created = api.Engagement.History[^1];
            Assert.Equal(HttpMethod.Post, created.Method);
            Assert.Equal("/downloads", created.Target);
            using var createBody = JsonDocument.Parse(created.Body!);
            Assert.Equal(VoiceId, createBody.RootElement.GetProperty("voiceId").GetGuid());

            using var list = await api.SendAsync(HttpMethod.Get, "/downloads?status=Pending&limit=5&offset=1", bearer: VerifiedToken());
            Assert.Equal(HttpStatusCode.OK, list.StatusCode);
            AssertDownload(Assert.Single((await ApiJson.ReadAsync(list)).GetProperty("items").EnumerateArray()), "Pending", null);
            Assert.Equal("/downloads?limit=5&offset=1&status=Pending", api.Engagement.History[^1].Target);

            using var complete = await api.SendAsync(HttpMethod.Post, $"/downloads/{VoiceId:D}/complete", bearer: VerifiedToken());
            Assert.Equal(HttpStatusCode.OK, complete.StatusCode);
            AssertDownload((await ApiJson.ReadAsync(complete)).GetProperty("download"), "Completed", completedAt);
            Assert.Equal(HttpMethod.Post, api.Engagement.History[^1].Method);
            Assert.Equal($"/downloads/{VoiceId:D}/complete", api.Engagement.History[^1].Target);
        }
        finally { api.Engagement.Handle = null; }
    }

    private static void AssertDownload(JsonElement download, string status, DateTimeOffset? completedAt)
    {
        Assert.Equal(DownloadId, download.GetProperty("id").GetGuid());
        Assert.Equal(VoiceId, download.GetProperty("voiceId").GetGuid());
        Assert.Equal("قسمت", download.GetProperty("title").GetString());
        Assert.Equal(status, download.GetProperty("status").GetString());
        Assert.Equal(CreatedAt, download.GetProperty("requestedAt").GetDateTimeOffset());
        if (completedAt is null) Assert.Equal(JsonValueKind.Null, download.GetProperty("completedAt").ValueKind);
        else Assert.Equal(completedAt.Value, download.GetProperty("completedAt").GetDateTimeOffset());
    }

    private static string VerifiedToken() => TestTokens.Create(Guid.NewGuid(), roles: ["Listener"]);

    private static HttpResponseMessage Json(object body, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = JsonContent.Create(body) };
}
