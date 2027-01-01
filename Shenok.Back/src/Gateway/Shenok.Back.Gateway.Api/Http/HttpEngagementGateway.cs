using Shenok.Back.Application.Abstractions.Exceptions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Api.Http;

internal sealed class HttpEngagementGateway(IHttpClientFactory factory) : IEngagementGateway
{
    public async Task<IReadOnlyList<VoiceLikeItem>> GetVoiceLikesAsync(
        Guid userId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken) =>
        await Downstream.GetAsync<List<VoiceLikeItem>>(Client(),
            "voice-likes?voiceIds=" + string.Join(',', voiceIds.Select(id => id.ToString("D"))),
            "Engagement", cancellationToken);

    public Task SetVoiceLikeAsync(Guid userId, Guid voiceId, bool liked, CancellationToken cancellationToken) =>
        liked
            ? Downstream.PostAsync(Client(), $"voices/{voiceId:D}/like", new { }, "Engagement", cancellationToken)
            : Downstream.DeleteAsync(Client(), $"voices/{voiceId:D}/like", "Engagement", cancellationToken);

    public async Task<ScanUnlock> RegisterScanAsync(
        string scanId,
        Guid waveformId,
        Guid voiceId,
        Guid pageId,
        CancellationToken cancellationToken)
    {
        var unlock = await Downstream.PostAsync<ScanPayload>(
            Client(),
            "internal/scans",
            new ScanBody(scanId, waveformId, voiceId, pageId),
            "Engagement",
            cancellationToken);
        if (unlock.ResumePositionSeconds < 0)
            throw new UnavailableException("Engagement is unavailable.");

        return new ScanUnlock(unlock.PromptFollow, unlock.ResumePositionSeconds);
    }

    public Task FollowAsync(Guid pageId, CancellationToken cancellationToken) =>
        Downstream.PostAsync(Client(), $"internal/pages/{pageId:D}/follow", new { }, "Engagement", cancellationToken);

    public Task UnfollowAsync(Guid pageId, CancellationToken cancellationToken) =>
        Downstream.DeleteAsync(Client(), $"internal/pages/{pageId:D}/follow", "Engagement", cancellationToken);

    public async Task<ListeningSnapshot> GetListeningStateAsync(
        Guid pageId,
        IReadOnlyList<Guid> voiceIds,
        CancellationToken cancellationToken)
    {
        var snapshot = await Downstream.PostAsync<ListeningPayload>(
            Client(),
            "internal/listening-state",
            new ListeningBody(pageId, voiceIds),
            "Engagement",
            cancellationToken);
        if (snapshot.Voices is null)
            throw new UnavailableException("Engagement is unavailable.");

        return new ListeningSnapshot(snapshot.IsFollowing, snapshot.Unlocked, snapshot.Voices);
    }

    public async Task<bool> CanPlayAsync(Guid pageId, CancellationToken cancellationToken)
    {
        var playback = await Downstream.PostAsync<CanPlayPayload>(
            Client(),
            "internal/can-play",
            new PageBody(pageId),
            "Engagement",
            cancellationToken);
        return playback.CanPlay;
    }

    public Task ReportProgressAsync(
        Guid voiceId,
        string playSessionId,
        int positionSeconds,
        bool completed,
        bool isSeek,
        CancellationToken cancellationToken) =>
        Downstream.PostAsync(
            Client(),
            "internal/progress",
            new ProgressBody(voiceId, playSessionId, positionSeconds, completed, isSeek),
            "Engagement",
            cancellationToken);

    // Favorites
    public async Task<IReadOnlyList<FavoriteItem>> GetFavoritesAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken)
    {
        var items = await Downstream.GetAsync<List<FavoriteItemPayload>>(
            Client(),
            $"favorites?limit={limit}&offset={offset}",
            "Engagement",
            cancellationToken);
        return items.Select(i => new FavoriteItem(i.PageId, i.CreatedAt)).ToList();
    }

    public Task AddFavoriteAsync(Guid userId, Guid pageId, CancellationToken cancellationToken) =>
        Downstream.PostAsync(Client(), "favorites", new AddFavoriteBody(pageId), "Engagement", cancellationToken);

    public Task RemoveFavoriteAsync(Guid userId, Guid pageId, CancellationToken cancellationToken) =>
        Downstream.DeleteAsync(Client(), $"favorites/{pageId:D}", "Engagement", cancellationToken);

    // Playlists
    public async Task<IReadOnlyList<PlaylistSummary>> GetPlaylistsAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken)
    {
        var items = await Downstream.GetAsync<List<PlaylistSummaryPayload>>(
            Client(),
            $"playlists?limit={limit}&offset={offset}",
            "Engagement",
            cancellationToken);
        return items.Select(i => new PlaylistSummary(i.Id, i.Name, i.VoiceCount, i.UpdatedAt)).ToList();
    }

    public async Task<CreatePlaylistResponse> CreatePlaylistAsync(Guid userId, string name, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken)
    {
        var response = await Downstream.PostAsync<CreatePlaylistPayload>(
            Client(),
            "playlists",
            new CreatePlaylistBody(name, voiceIds),
            "Engagement",
            cancellationToken);
        return new CreatePlaylistResponse(response.PlaylistId);
    }

    public async Task<PlaylistDetail?> GetPlaylistAsync(Guid userId, Guid playlistId, CancellationToken cancellationToken)
    {
        var response = await Downstream.GetAsync<PlaylistDetailPayload>(
            Client(),
            $"playlists/{playlistId:D}",
            "Engagement",
            cancellationToken);
        return response is null ? null : new PlaylistDetail(response.Id, response.Name, response.VoiceIds, response.CreatedAt, response.UpdatedAt);
    }

    public Task UpdatePlaylistAsync(Guid userId, Guid playlistId, string name, CancellationToken cancellationToken) =>
        Downstream.PutAsync(Client(), $"playlists/{playlistId:D}", new RenamePlaylistBody(name), "Engagement", cancellationToken);

    public Task ReplacePlaylistVoicesAsync(Guid userId, Guid playlistId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken) =>
        Downstream.PutAsync(Client(), $"playlists/{playlistId:D}/voices", new ReplacePlaylistVoicesBody(voiceIds), "Engagement", cancellationToken);

    public Task DeletePlaylistAsync(Guid userId, Guid playlistId, CancellationToken cancellationToken) =>
        Downstream.DeleteAsync(Client(), $"playlists/{playlistId:D}", "Engagement", cancellationToken);

    // Downloads
    public async Task<IReadOnlyList<DownloadItem>> GetDownloadsAsync(Guid userId, string? status, int limit, int offset, CancellationToken cancellationToken)
    {
        var query = $"limit={limit}&offset={offset}";
        if (!string.IsNullOrEmpty(status))
            query += $"&status={Uri.EscapeDataString(status)}";

        var items = await Downstream.GetAsync<List<DownloadPayload>>(
            Client(),
            $"downloads?{query}",
            "Engagement",
            cancellationToken);
        return items.Select(i => new DownloadItem(i.Id, i.VoiceId, i.Title, i.Status, i.RequestedAt, i.CompletedAt)).ToList();
    }

    public async Task<DownloadItem> RequestDownloadAsync(Guid userId, Guid voiceId, CancellationToken cancellationToken)
    {
        var response = await Downstream.PostAsync<DownloadPayload>(
            Client(),
            "downloads",
            new RequestDownloadBody(voiceId),
            "Engagement",
            cancellationToken);
        return new DownloadItem(response.Id, response.VoiceId, response.Title, response.Status, response.RequestedAt, response.CompletedAt);
    }

    public async Task<DownloadItem> CompleteDownloadAsync(Guid userId, Guid voiceId, CancellationToken cancellationToken)
    {
        var response = await Downstream.PostAsync<DownloadPayload>(
            Client(),
            $"downloads/{voiceId:D}/complete",
            new { },
            "Engagement",
            cancellationToken);
        return new DownloadItem(response.Id, response.VoiceId, response.Title, response.Status, response.RequestedAt, response.CompletedAt);
    }

    // Store
    public async Task<StoreProductResponse?> GetStoreProductAsync(Guid pageId, CancellationToken cancellationToken)
    {
        var response = await Downstream.GetAsync<StoreProductPayload>(
            Client(),
            $"store/products/{pageId:D}",
            "Engagement",
            cancellationToken);
        return response is null ? null : new StoreProductResponse(response.PageId, response.Title, response.Available);
    }

    // Library
    public async Task<IReadOnlyList<FollowedPage>> GetFollowingAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken)
    {
        var items = await Downstream.GetAsync<List<FollowedPagePayload>>(
            Client(),
            $"library/following?limit={limit}&offset={offset}",
            "Engagement",
            cancellationToken);
        return items.Select(i => new FollowedPage(i.PageId, i.FollowedAt)).ToList();
    }

    // Profile
    public async Task<UserListeningStats> GetListeningStatsAsync(
        Guid userId,
        CancellationToken cancellationToken) =>
        await Downstream.GetAsync<UserListeningStats>(
            Client(),
            $"internal/users/{userId:D}/listening-stats",
            "Engagement",
            cancellationToken);

    public async Task<IReadOnlyList<UserBadge>> GetBadgesAsync(
        Guid userId,
        CancellationToken cancellationToken) =>
        await Downstream.GetAsync<List<UserBadge>>(
            Client(),
            $"internal/users/{userId:D}/badges",
            "Engagement",
            cancellationToken);

    public async Task<WeeklyListeningGoal> GetWeeklyListeningGoalAsync(
        Guid userId,
        CancellationToken cancellationToken) =>
        await Downstream.GetAsync<WeeklyListeningGoal>(
            Client(),
            $"internal/users/{userId:D}/weekly-goal",
            "Engagement",
            cancellationToken);

    private HttpClient Client() => factory.CreateClient(GatewayClients.Engagement);

    private sealed record ScanBody(string ScanId, Guid WaveformId, Guid VoiceId, Guid PageId);

    private sealed record ScanPayload(bool PromptFollow, int ResumePositionSeconds);

    private sealed record ListeningBody(Guid PageId, IReadOnlyList<Guid> VoiceIds);

    private sealed record ListeningPayload(bool IsFollowing, bool Unlocked, IReadOnlyList<ListeningVoice> Voices);

    private sealed record PageBody(Guid PageId);

    private sealed record CanPlayPayload(bool CanPlay);

    private sealed record ProgressBody(
        Guid VoiceId,
        string PlaySessionId,
        int PositionSeconds,
        bool Completed,
        bool IsSeek);

    // Favorites
    private sealed record AddFavoriteBody(Guid PageId);

    private sealed record FavoriteItemPayload(Guid PageId, DateTimeOffset CreatedAt);

    // Playlists
    private sealed record CreatePlaylistBody(string Name, IReadOnlyList<Guid> VoiceIds);

    private sealed record RenamePlaylistBody(string Name);

    private sealed record ReplacePlaylistVoicesBody(IReadOnlyList<Guid> VoiceIds);

    private sealed record PlaylistSummaryPayload(Guid Id, string Name, int VoiceCount, DateTimeOffset UpdatedAt);

    private sealed record CreatePlaylistPayload(Guid PlaylistId);

    private sealed record PlaylistDetailPayload(Guid Id, string Name, IReadOnlyList<Guid> VoiceIds, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);

    // Downloads
    private sealed record RequestDownloadBody(Guid VoiceId);

    private sealed record DownloadsPayload(IReadOnlyList<DownloadPayload> Items);

    private sealed record DownloadPayload(Guid Id, Guid VoiceId, string? Title, string Status, DateTimeOffset RequestedAt, DateTimeOffset? CompletedAt);

    // Store
    private sealed record StoreProductPayload(Guid PageId, string Title, bool Available);

    // Library
    private sealed record FollowedPagePayload(Guid PageId, DateTimeOffset FollowedAt);
}
