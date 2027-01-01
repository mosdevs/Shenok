namespace Shenok.Back.Gateway.Application.Common.Interfaces;

public sealed record ScanImage(string ContentType, byte[] Image);

public sealed record WaveformHit(Guid WaveformId, string TargetType, Guid TargetId);

public sealed record CatalogVoice(
    Guid VoiceId,
    string Title,
    double? DurationSeconds,
    string? PackagingStatus);

public sealed record CatalogPage(
    Guid PageId,
    Guid OwnerId,
    string Title,
    string? CoverImageUrl,
    long SubscriberCount,
    IReadOnlyList<CatalogVoice> Voices,
    string? Status = null);

public sealed record CatalogVoiceDetail(
    Guid VoiceId,
    Guid PageId,
    string Title,
    double? DurationSeconds,
    string? PackagingStatus);

public sealed record IssuedPlaylist(string Playlist, long ExpiresUnixSeconds);

public sealed record PageCard(Guid Id, string Title, string? Cover, long SubscriberCount);

public sealed record UserListeningStats(
    int TotalPlays,
    int TotalListeningSeconds,
    int CompletedVoices,
    DateTimeOffset? LastPlayedAt);

public sealed record UserBadge(
    string BadgeId,
    string Name,
    string Description,
    bool IsEarned,
    int Progress,
    int Target,
    DateTimeOffset? EarnedAt);

public sealed record WeeklyListeningGoal(
    DateOnly WeekStart,
    int TargetSeconds,
    int ListenedSeconds,
    bool IsMet);

/// <summary>
/// A downstream HTTP result copied through the Gateway. The body is the raw payload.
/// <see cref="Location"/> is a relative path, never an internal host.
/// </summary>
public sealed record ProxiedResponse(int StatusCode, string? ContentType, byte[] Body, string? Location = null);

/// <summary>
/// One private media segment. The caller owns <see cref="Content"/> and must dispose it.
/// </summary>
public sealed record OpenedSegment(Stream Content, long Length, string ContentType);

public sealed record ScanUnlock(bool PromptFollow, int ResumePositionSeconds);

public sealed record ListeningVoice(Guid VoiceId, bool IsCompleted, int PositionSeconds);

public sealed record ListeningSnapshot(
    bool IsFollowing,
    bool Unlocked,
    IReadOnlyList<ListeningVoice> Voices);

/// <summary>
/// Image decode. A null result is a miss and must not unlock anything.
/// </summary>
public interface IScanDecoder
{
    Task<WaveformHit?> DecodeAsync(ScanImage image, CancellationToken cancellationToken);
}

public interface IContentGateway
{
    Task<CatalogPage> GetPageAsync(Guid pageId, CancellationToken cancellationToken);

    Task<CatalogVoiceDetail> GetVoiceAsync(Guid voiceId, CancellationToken cancellationToken);

    Task<IssuedPlaylist> IssuePlaylistAsync(Guid voiceId, Guid? waveformId, CancellationToken cancellationToken);

    Task<IReadOnlyList<PageCard>> SearchPagesAsync(
        string? query,
        string? sort,
        int? publicationYear,
        int limit,
        int offset,
        CancellationToken cancellationToken);

    /// <summary>
    /// Opens one private segment after the Gateway has checked the signature.
    /// The stream is Content's object. This port does not copy it into a buffer.
    /// </summary>
    Task<OpenedSegment> OpenSegmentAsync(Guid voiceId, string relativePath, CancellationToken cancellationToken);

    Task<ProxiedResponse> CreatePageAsync(
        string? title,
        string? description,
        string? coverImageUrl,
        CancellationToken cancellationToken);

    Task<ProxiedResponse> UpdatePageAsync(
        Guid pageId,
        string? title,
        string? description,
        string? coverImageUrl,
        CancellationToken cancellationToken);

    Task<ProxiedResponse> PublishPageAsync(Guid pageId, CancellationToken cancellationToken);

    Task<ProxiedResponse> ArchivePageAsync(Guid pageId, CancellationToken cancellationToken);

    Task<ProxiedResponse> ReorderVoicesAsync(
        Guid pageId,
        IReadOnlyList<Guid>? voiceIds,
        CancellationToken cancellationToken);

    Task<ProxiedResponse> AddVoiceAsync(Guid pageId, Guid voiceId, CancellationToken cancellationToken);

    Task<ProxiedResponse> UploadVoiceAsync(
        Guid pageId,
        string? title,
        string? contentType,
        long sizeBytes,
        Stream content,
        CancellationToken cancellationToken);

    Task<ProxiedResponse> UpdateVoiceTitleAsync(Guid voiceId, string? title, CancellationToken cancellationToken);

    Task<ProxiedResponse> RegisterWaveformAsync(
        string? targetType,
        Guid targetId,
        CancellationToken cancellationToken);

    Task<ProxiedResponse> RevokeWaveformAsync(Guid waveformId, CancellationToken cancellationToken);
}

public interface IEngagementGateway
{
    Task<IReadOnlyList<VoiceLikeItem>> GetVoiceLikesAsync(Guid userId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken);
    Task SetVoiceLikeAsync(Guid userId, Guid voiceId, bool liked, CancellationToken cancellationToken);

    Task<ScanUnlock> RegisterScanAsync(
        string scanId,
        Guid waveformId,
        Guid voiceId,
        Guid pageId,
        CancellationToken cancellationToken);

    Task FollowAsync(Guid pageId, CancellationToken cancellationToken);

    Task UnfollowAsync(Guid pageId, CancellationToken cancellationToken);

    Task<ListeningSnapshot> GetListeningStateAsync(
        Guid pageId,
        IReadOnlyList<Guid> voiceIds,
        CancellationToken cancellationToken);

    Task<bool> CanPlayAsync(Guid pageId, CancellationToken cancellationToken);

    Task ReportProgressAsync(
        Guid voiceId,
        string playSessionId,
        int positionSeconds,
        bool completed,
        bool isSeek,
        CancellationToken cancellationToken);

    // Favorites
    Task<IReadOnlyList<FavoriteItem>> GetFavoritesAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken);
    Task AddFavoriteAsync(Guid userId, Guid pageId, CancellationToken cancellationToken);
    Task RemoveFavoriteAsync(Guid userId, Guid pageId, CancellationToken cancellationToken);

    // Playlists
    Task<IReadOnlyList<PlaylistSummary>> GetPlaylistsAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken);
    Task<CreatePlaylistResponse> CreatePlaylistAsync(Guid userId, string name, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken);
    Task<PlaylistDetail?> GetPlaylistAsync(Guid userId, Guid playlistId, CancellationToken cancellationToken);
    Task UpdatePlaylistAsync(Guid userId, Guid playlistId, string name, CancellationToken cancellationToken);
    Task ReplacePlaylistVoicesAsync(Guid userId, Guid playlistId, IReadOnlyList<Guid> voiceIds, CancellationToken cancellationToken);
    Task DeletePlaylistAsync(Guid userId, Guid playlistId, CancellationToken cancellationToken);

    // Downloads
    Task<IReadOnlyList<DownloadItem>> GetDownloadsAsync(Guid userId, string? status, int limit, int offset, CancellationToken cancellationToken);
    Task<DownloadItem> RequestDownloadAsync(Guid userId, Guid voiceId, CancellationToken cancellationToken);
    Task<DownloadItem> CompleteDownloadAsync(Guid userId, Guid voiceId, CancellationToken cancellationToken);

    // Store
    Task<StoreProductResponse?> GetStoreProductAsync(Guid pageId, CancellationToken cancellationToken);

    // Library
    Task<IReadOnlyList<FollowedPage>> GetFollowingAsync(Guid userId, int limit, int offset, CancellationToken cancellationToken);

    // Profile
    Task<UserListeningStats> GetListeningStatsAsync(Guid userId, CancellationToken cancellationToken);

    Task<IReadOnlyList<UserBadge>> GetBadgesAsync(Guid userId, CancellationToken cancellationToken);

    Task<WeeklyListeningGoal> GetWeeklyListeningGoalAsync(Guid userId, CancellationToken cancellationToken);
}

public sealed record FavoriteItem(Guid PageId, DateTimeOffset CreatedAt);

/// <summary>An episode liked by the authenticated caller.</summary>
public sealed record VoiceLikeItem(Guid VoiceId, DateTimeOffset CreatedAt);

public sealed record PlaylistSummary(Guid Id, string Name, int VoiceCount, DateTimeOffset UpdatedAt);

public sealed record PlaylistDetail(Guid Id, string Name, IReadOnlyList<Guid> VoiceIds, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);

public sealed record CreatePlaylistResponse(Guid PlaylistId);

public sealed record DownloadItem(Guid Id, Guid VoiceId, string? Title, string Status, DateTimeOffset RequestedAt, DateTimeOffset? CompletedAt);

public sealed record StoreProductResponse(Guid PageId, string Title, bool Available);

public sealed record FollowedPage(Guid PageId, DateTimeOffset FollowedAt);

/// <summary>
/// Builds and checks the short-lived playlist and segment URLs.
/// Content chooses the expiry when it issues the playlist. This port only signs that instant.
/// The scan URL carries a waveform id. A page-list play signs the same playlist path without one.
/// </summary>
public interface IPlaybackLink
{
    string PlaylistUrl(Guid voiceId, Guid waveformId, long expiresUnixSeconds);

    string PlaylistUrl(Guid voiceId, long expiresUnixSeconds);

    bool SignatureMatches(Guid voiceId, Guid waveformId, long expiresUnixSeconds, string signature);

    bool SignatureMatches(Guid voiceId, long expiresUnixSeconds, string signature);

    bool SegmentSignatureMatches(Guid voiceId, string relativePath, long expiresUnixSeconds, string signature);
}
