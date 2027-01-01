using Shenok.Back.Application.Abstractions.Exceptions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Tests;

internal sealed class ScriptedDecoder(WaveformHit? hit) : IScanDecoder
{
    public int Calls { get; private set; }

    public Task<WaveformHit?> DecodeAsync(ScanImage image, CancellationToken cancellationToken)
    {
        Calls++;
        return Task.FromResult(hit);
    }
}

internal sealed class FakeContent : IContentGateway
{
    public CatalogPage? Page { get; set; }

    public CatalogVoiceDetail? Voice { get; set; }

    public List<PageCard> SearchResults { get; } = [];
    public List<(string? Query, string? Sort, int? Year, int Limit, int Offset)> SearchQueries { get; } = [];

    public IssuedPlaylist Playlist { get; set; } = new("#EXTM3U\n", 1_700_000_000);

    public Exception? PlaylistFailure { get; set; }

    public Action? OnIssue { get; set; }

    public List<Guid> Pages { get; } = [];

    public List<Guid> Voices { get; } = [];

    public List<(Guid VoiceId, Guid? WaveformId)> Playlists { get; } = [];

    public List<string> Segments { get; } = [];

    public List<string> Commands { get; } = [];

    public Task<CatalogPage> GetPageAsync(Guid pageId, CancellationToken cancellationToken)
    {
        Pages.Add(pageId);
        if (Page is null || Page.PageId != pageId)
            throw new NotFoundException("Page was not found.");

        return Task.FromResult(Page);
    }

    public Task<CatalogVoiceDetail> GetVoiceAsync(Guid voiceId, CancellationToken cancellationToken)
    {
        Voices.Add(voiceId);
        if (Voice is null || Voice.VoiceId != voiceId)
            throw new NotFoundException("Voice was not found.");

        return Task.FromResult(Voice);
    }

    public Task<IReadOnlyList<PageCard>> SearchPagesAsync(
        string? query,
        string? sort,
        int? publicationYear,
        int limit,
        int offset,
        CancellationToken cancellationToken)
    {
        SearchQueries.Add((query, sort, publicationYear, limit, offset));
        return Task.FromResult<IReadOnlyList<PageCard>>(SearchResults);
    }

    public Task<IssuedPlaylist> IssuePlaylistAsync(Guid voiceId, Guid? waveformId, CancellationToken cancellationToken)
    {
        OnIssue?.Invoke();
        if (PlaylistFailure is not null)
            throw PlaylistFailure;

        Playlists.Add((voiceId, waveformId));
        return Task.FromResult(Playlist);
    }

    public Task<OpenedSegment> OpenSegmentAsync(Guid voiceId, string relativePath, CancellationToken cancellationToken)
    {
        Segments.Add(relativePath);
        var bytes = new byte[] { 9, 8, 7 };
        return Task.FromResult(new OpenedSegment(new MemoryStream(bytes, writable: false), bytes.Length, "video/mp2t"));
    }

    public Task<ProxiedResponse> CreatePageAsync(
        string? title,
        string? description,
        string? coverImageUrl,
        CancellationToken cancellationToken) =>
        Record("create-page");

    public Task<ProxiedResponse> UpdatePageAsync(
        Guid pageId,
        string? title,
        string? description,
        string? coverImageUrl,
        CancellationToken cancellationToken) =>
        Record("update-page");

    public Task<ProxiedResponse> PublishPageAsync(Guid pageId, CancellationToken cancellationToken) =>
        Record("publish-page");

    public Task<ProxiedResponse> ArchivePageAsync(Guid pageId, CancellationToken cancellationToken) =>
        Record("archive-page");

    public Task<ProxiedResponse> ReorderVoicesAsync(
        Guid pageId,
        IReadOnlyList<Guid>? voiceIds,
        CancellationToken cancellationToken) =>
        Record("reorder");

    public Task<ProxiedResponse> AddVoiceAsync(Guid pageId, Guid voiceId, CancellationToken cancellationToken) =>
        Record("add-voice");

    public Task<ProxiedResponse> UploadVoiceAsync(
        Guid pageId,
        string? title,
        string? contentType,
        long sizeBytes,
        Stream content,
        CancellationToken cancellationToken) =>
        Record("upload");

    public Task<ProxiedResponse> UpdateVoiceTitleAsync(Guid voiceId, string? title, CancellationToken cancellationToken) =>
        Record("update-voice");

    public Task<ProxiedResponse> RegisterWaveformAsync(
        string? targetType,
        Guid targetId,
        CancellationToken cancellationToken) =>
        Record("register-waveform");

    public Task<ProxiedResponse> RevokeWaveformAsync(Guid waveformId, CancellationToken cancellationToken) =>
        Record("revoke-waveform");

    private Task<ProxiedResponse> Record(string command)
    {
        Commands.Add(command);
        return Task.FromResult(new ProxiedResponse(204, null, []));
    }
}

internal sealed class FakeEngagement : IEngagementGateway
{
    public List<(Guid UserId, Guid VoiceId, bool Liked)> VoiceLikeChanges { get; } = [];
    public List<VoiceLikeItem> VoiceLikes { get; } = [];
    public Task<IReadOnlyList<VoiceLikeItem>> GetVoiceLikesAsync(Guid userId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<VoiceLikeItem>>(VoiceLikes.Where(item => voiceIds.Contains(item.VoiceId)).ToArray());
    public Task SetVoiceLikeAsync(Guid userId, Guid voiceId, bool liked, CancellationToken cancellationToken)
    {
        VoiceLikeChanges.Add((userId, voiceId, liked));
        return Task.CompletedTask;
    }

    public ScanUnlock Unlock { get; set; } = new(PromptFollow: true, ResumePositionSeconds: 0);

    public bool Unlocked { get; set; }

    public bool Following { get; set; }

    public List<ListeningVoice> Listening { get; } = [];

    public List<(string ScanId, Guid WaveformId, Guid VoiceId, Guid PageId)> Scans { get; } = [];

    public int Unlocks { get; private set; }

    private readonly HashSet<string> _receipts = new(StringComparer.Ordinal);

    public List<Guid> Follows { get; } = [];

    public List<Guid> Unfollows { get; } = [];

    public List<Guid> CanPlayPages { get; } = [];

    public List<(Guid VoiceId, string SessionId, int Position, bool Completed, bool IsSeek)> Progress { get; } = [];

    // Favorites
    public List<(Guid UserId, Guid PageId)> Favorites { get; } = [];
    public List<(Guid UserId, Guid PageId)> RemovedFavorites { get; } = [];

    // Playlists
    public List<(Guid UserId, string Name, IReadOnlyList<Guid> VoiceIds)> CreatedPlaylists { get; } = [];
    public List<(Guid UserId, Guid PlaylistId, string Name)> UpdatedPlaylists { get; } = [];
    public List<(Guid UserId, Guid PlaylistId, IReadOnlyList<Guid> VoiceIds)> ReplacedPlaylistVoices { get; } = [];
    public List<(Guid UserId, Guid PlaylistId)> DeletedPlaylists { get; } = [];

    // Downloads
    public List<(Guid UserId, Guid VoiceId)> RequestedDownloads { get; } = [];
    public List<(Guid UserId, Guid VoiceId)> CompletedDownloads { get; } = [];

    // Store
    public List<Guid> StoreProducts { get; } = [];

    // Library
    public List<(Guid UserId, int Limit, int Offset)> FollowingQueries { get; } = [];

    // Profile
    public List<Guid> StatsQueries { get; } = [];
    public List<Guid> BadgesQueries { get; } = [];
    public List<Guid> WeeklyGoalQueries { get; } = [];

    public UserListeningStats? StatsResult;
    public List<UserBadge> BadgesResult { get; } = [];
    public WeeklyListeningGoal WeeklyGoalResult { get; set; } = new(DateOnly.FromDateTime(DateTime.UtcNow.Date), 18000, 0, false);

    public Task<ScanUnlock> RegisterScanAsync(
        string scanId,
        Guid waveformId,
        Guid voiceId,
        Guid pageId,
        CancellationToken cancellationToken)
    {
        Scans.Add((scanId, waveformId, voiceId, pageId));
        if (_receipts.Add(scanId))
            Unlocks++;

        return Task.FromResult(Unlock);
    }

    public Task FollowAsync(Guid pageId, CancellationToken cancellationToken)
    {
        Follows.Add(pageId);
        return Task.CompletedTask;
    }

    public Task UnfollowAsync(Guid pageId, CancellationToken cancellationToken)
    {
        Unfollows.Add(pageId);
        return Task.CompletedTask;
    }

    public Task<ListeningSnapshot> GetListeningStateAsync(
        Guid pageId,
        IReadOnlyList<Guid> voiceIds,
        CancellationToken cancellationToken) =>
        Task.FromResult(new ListeningSnapshot(Following, Unlocked, Listening));

    public Task<bool> CanPlayAsync(Guid pageId, CancellationToken cancellationToken)
    {
        CanPlayPages.Add(pageId);
        return Task.FromResult(Unlocked);
    }

    public Task ReportProgressAsync(
        Guid voiceId,
        string playSessionId,
        int positionSeconds,
        bool completed,
        bool isSeek,
        CancellationToken cancellationToken)
    {
        Progress.Add((voiceId, playSessionId, positionSeconds, completed, isSeek));
        return Task.CompletedTask;
    }

    // Favorites
    public Task<IReadOnlyList<FavoriteItem>> GetFavoritesAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken)
    {
        var items = Favorites
            .Where(f => f.UserId == userId)
            .Skip(offset)
            .Take(limit)
            .Select(f => new FavoriteItem(f.PageId, DateTimeOffset.UtcNow))
            .ToList();
        return Task.FromResult<IReadOnlyList<FavoriteItem>>(items);
    }

    public Task AddFavoriteAsync(Guid userId, Guid pageId, CancellationToken cancellationToken)
    {
        Favorites.Add((userId, pageId));
        return Task.CompletedTask;
    }

    public Task RemoveFavoriteAsync(Guid userId, Guid pageId, CancellationToken cancellationToken)
    {
        RemovedFavorites.Add((userId, pageId));
        return Task.CompletedTask;
    }

    // Playlists
    public Task<IReadOnlyList<PlaylistSummary>> GetPlaylistsAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken)
    {
        var items = CreatedPlaylists
            .Where(p => p.UserId == userId)
            .Skip(offset)
            .Take(limit)
            .Select((p, i) => new PlaylistSummary(Guid.NewGuid(), p.Name, p.VoiceIds.Count, DateTimeOffset.UtcNow))
            .ToList();
        return Task.FromResult<IReadOnlyList<PlaylistSummary>>(items);
    }

    public Task<CreatePlaylistResponse> CreatePlaylistAsync(Guid userId, string name, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken)
    {
        CreatedPlaylists.Add((userId, name, voiceIds));
        return Task.FromResult(new CreatePlaylistResponse(Guid.NewGuid()));
    }

    public Task<PlaylistDetail?> GetPlaylistAsync(Guid userId, Guid playlistId, CancellationToken cancellationToken)
    {
        var playlist = CreatedPlaylists.FirstOrDefault(p => p.UserId == userId);
        if (playlist == default)
            return Task.FromResult<PlaylistDetail?>(null);
        return Task.FromResult<PlaylistDetail?>(new PlaylistDetail(playlistId, playlist.Name, playlist.VoiceIds, DateTimeOffset.UtcNow, DateTimeOffset.UtcNow));
    }

    public Task UpdatePlaylistAsync(Guid userId, Guid playlistId, string name, CancellationToken cancellationToken)
    {
        UpdatedPlaylists.Add((userId, playlistId, name));
        return Task.CompletedTask;
    }

    public Task ReplacePlaylistVoicesAsync(Guid userId, Guid playlistId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken)
    {
        ReplacedPlaylistVoices.Add((userId, playlistId, voiceIds));
        return Task.CompletedTask;
    }

    public Task DeletePlaylistAsync(Guid userId, Guid playlistId, CancellationToken cancellationToken)
    {
        DeletedPlaylists.Add((userId, playlistId));
        return Task.CompletedTask;
    }

    // Downloads
    public Task<IReadOnlyList<DownloadItem>> GetDownloadsAsync(Guid userId, string? status, int limit, int offset, CancellationToken cancellationToken)
    {
        var items = RequestedDownloads
            .Where(d => d.UserId == userId)
            .Skip(offset)
            .Take(limit)
            .Select(d => new DownloadItem(Guid.NewGuid(), d.VoiceId, null, "Pending", DateTimeOffset.UtcNow, null))
            .ToList();
        return Task.FromResult<IReadOnlyList<DownloadItem>>(items);
    }

    public Task<DownloadItem> RequestDownloadAsync(Guid userId, Guid voiceId, CancellationToken cancellationToken)
    {
        RequestedDownloads.Add((userId, voiceId));
        return Task.FromResult(new DownloadItem(Guid.NewGuid(), voiceId, null, "Pending", DateTimeOffset.UtcNow, null));
    }

    public Task<DownloadItem> CompleteDownloadAsync(Guid userId, Guid voiceId, CancellationToken cancellationToken)
    {
        CompletedDownloads.Add((userId, voiceId));
        return Task.FromResult(new DownloadItem(Guid.NewGuid(), voiceId, null, "Completed", DateTimeOffset.UtcNow, DateTimeOffset.UtcNow));
    }

    // Store
    public Task<StoreProductResponse?> GetStoreProductAsync(Guid pageId, CancellationToken cancellationToken)
    {
        StoreProducts.Add(pageId);
        return Task.FromResult<StoreProductResponse?>(new StoreProductResponse(pageId, "Test Product", true));
    }

    // Library
    public Task<IReadOnlyList<FollowedPage>> GetFollowingAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken)
    {
        FollowingQueries.Add((userId, limit, offset));
        var items = Enumerable.Range(0, Math.Min(limit, 3))
            .Select(i => new FollowedPage(Guid.NewGuid(), DateTimeOffset.UtcNow))
            .ToList();
        return Task.FromResult<IReadOnlyList<FollowedPage>>(items);
    }

    // Profile
    public Task<UserListeningStats> GetListeningStatsAsync(Guid userId, CancellationToken cancellationToken)
    {
        StatsQueries.Add(userId);
        return Task.FromResult(StatsResult ?? new UserListeningStats(0, 0, 0, null));
    }

    public Task<IReadOnlyList<UserBadge>> GetBadgesAsync(Guid userId, CancellationToken cancellationToken)
    {
        BadgesQueries.Add(userId);
        return Task.FromResult<IReadOnlyList<UserBadge>>(BadgesResult);
    }

    public Task<WeeklyListeningGoal> GetWeeklyListeningGoalAsync(Guid userId, CancellationToken cancellationToken)
    {
        WeeklyGoalQueries.Add(userId);
        return Task.FromResult(WeeklyGoalResult);
    }
}

internal sealed class FakeLinks : IPlaybackLink
{
    public string PlaylistUrl(Guid voiceId, Guid waveformId, long expiresUnixSeconds) =>
        $"https://playback.test/audio/{voiceId:D}/playlist.m3u8?waveformId={waveformId:D}&exp={expiresUnixSeconds}&sig=test";

    public string PlaylistUrl(Guid voiceId, long expiresUnixSeconds) =>
        $"https://playback.test/audio/{voiceId:D}/playlist.m3u8?exp={expiresUnixSeconds}&sig=test";

    public bool SignatureMatches(Guid voiceId, Guid waveformId, long expiresUnixSeconds, string signature) =>
        signature == "test" && waveformId != Guid.Empty;

    public bool SignatureMatches(Guid voiceId, long expiresUnixSeconds, string signature) =>
        signature == "test";

    public bool SegmentSignatureMatches(Guid voiceId, string relativePath, long expiresUnixSeconds, string signature) =>
        signature == "test" && voiceId != Guid.Empty && !string.IsNullOrWhiteSpace(relativePath);
}

internal sealed class FixedClock(DateTimeOffset utcNow) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => utcNow;
}
