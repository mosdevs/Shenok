using Shenok.Back.EngagementService.Application.Common;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Downloads;
using Shenok.Back.EngagementService.Domain.Aggregates.Favorites;
using Shenok.Back.EngagementService.Domain.Aggregates.ListeningRecords;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.PlaySessions;
using Shenok.Back.EngagementService.Domain.Aggregates.ScanReceipts;
using Shenok.Back.EngagementService.Domain.Aggregates.Store;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Api.Tests;

/// <summary>
/// Stages inserts until save. A primary-key clash discards the whole batch and throws
/// <see cref="EngagementInsertConflictException"/> so the use case can reload the winner.
/// </summary>
public sealed class EngagementMemory : IUnitOfWork
{
    private readonly Lock _gate = new();
    internal readonly Dictionary<string, ScanReceipt> _receipts = new(StringComparer.Ordinal);
    internal readonly Dictionary<UserPageRelationshipId, UserPageRelationship> _relationships = [];
    internal readonly Dictionary<ListeningRecordId, ListeningRecord> _listening = [];
    internal readonly Dictionary<string, PlaySession> _sessions = new(StringComparer.Ordinal);
    internal readonly Dictionary<FavoriteId, Favorite> _favorites = [];
    internal readonly Dictionary<PlaylistId, Playlist> _playlists = [];
    internal readonly Dictionary<DownloadId, Download> _downloads = [];
    internal readonly Dictionary<StoreProductId, StoreProduct> _storeProducts = [];
    private readonly List<PendingChange> _pending = [];

    internal object SyncRoot => _gate;

    public Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (_gate)
        {
            foreach (var change in _pending)
            {
                if (!change.Conflicts())
                    continue;

                var target = change.Target;
                _pending.Clear();
                throw new EngagementInsertConflictException(target);
            }

            foreach (var change in _pending)
                change.Commit();

            _pending.Clear();
            return Task.FromResult(1);
        }
    }

    public void Insert(ScanReceipt receipt)
    {
        ArgumentNullException.ThrowIfNull(receipt);
        Stage(
            () => _receipts.ContainsKey(receipt.Id.Value),
            EngagementInsertTarget.ScanReceipt,
            () => _receipts[receipt.Id.Value] = receipt);
    }

    public void Insert(UserPageRelationship relationship)
    {
        ArgumentNullException.ThrowIfNull(relationship);
        Stage(
            () => _relationships.ContainsKey(relationship.Id),
            EngagementInsertTarget.UserPageRelationship,
            () => _relationships[relationship.Id] = relationship);
    }

    public void Insert(ListeningRecord record)
    {
        ArgumentNullException.ThrowIfNull(record);
        Stage(
            () => _listening.ContainsKey(record.Id),
            EngagementInsertTarget.ListeningRecord,
            () => _listening[record.Id] = record);
    }

    public void Insert(PlaySession session)
    {
        ArgumentNullException.ThrowIfNull(session);
        Stage(
            () => _sessions.ContainsKey(session.Id.Value),
            EngagementInsertTarget.PlaySession,
            () => _sessions[session.Id.Value] = session);
    }

    public void Update(UserPageRelationship relationship)
    {
        ArgumentNullException.ThrowIfNull(relationship);
        Stage(conflicts: null, target: null, () => _relationships[relationship.Id] = relationship);
    }

    public void Update(ListeningRecord record)
    {
        ArgumentNullException.ThrowIfNull(record);
        Stage(conflicts: null, target: null, () => _listening[record.Id] = record);
    }

    public void Update(PlaySession session)
    {
        ArgumentNullException.ThrowIfNull(session);
        Stage(conflicts: null, target: null, () => _sessions[session.Id.Value] = session);
    }

    public void Insert(Favorite favorite)
    {
        ArgumentNullException.ThrowIfNull(favorite);
        Stage(
            () => _favorites.ContainsKey(favorite.Id),
            EngagementInsertTarget.Favorite,
            () => _favorites[favorite.Id] = favorite);
    }

    public void Insert(Playlist playlist)
    {
        ArgumentNullException.ThrowIfNull(playlist);
        Stage(
            () => _playlists.ContainsKey(playlist.Id),
            EngagementInsertTarget.Playlist,
            () => _playlists[playlist.Id] = playlist);
    }

    public void Insert(Download download)
    {
        ArgumentNullException.ThrowIfNull(download);
        Stage(
            () => _downloads.ContainsKey(download.Id),
            EngagementInsertTarget.Download,
            () => _downloads[download.Id] = download);
    }

    public void Insert(StoreProduct storeProduct)
    {
        ArgumentNullException.ThrowIfNull(storeProduct);
        Stage(
            () => _storeProducts.ContainsKey(storeProduct.Id),
            EngagementInsertTarget.StoreProduct,
            () => _storeProducts[storeProduct.Id] = storeProduct);
    }

    public void Update(Favorite favorite)
    {
        ArgumentNullException.ThrowIfNull(favorite);
        Stage(conflicts: null, target: null, () => _favorites[favorite.Id] = favorite);
    }

    public void Update(Playlist playlist)
    {
        ArgumentNullException.ThrowIfNull(playlist);
        Stage(conflicts: null, target: null, () => _playlists[playlist.Id] = playlist);
    }

    public void Update(Download download)
    {
        ArgumentNullException.ThrowIfNull(download);
        Stage(conflicts: null, target: null, () => _downloads[download.Id] = download);
    }

    public void Update(StoreProduct storeProduct)
    {
        ArgumentNullException.ThrowIfNull(storeProduct);
        Stage(conflicts: null, target: null, () => _storeProducts[storeProduct.Id] = storeProduct);
    }

    public ScanReceipt? Find(ScanId scanId)
    {
        lock (_gate)
            return _receipts.GetValueOrDefault(scanId.Value);
    }

    public UserPageRelationship? Find(UserId userId, PageId pageId)
    {
        lock (_gate)
            return _relationships.GetValueOrDefault(new UserPageRelationshipId(userId, pageId));
    }

    public IReadOnlyList<UserPageRelationship> FindByUser(UserId userId)
    {
        lock (_gate)
            return _relationships.Values.Where(r => r.UserId == userId).ToArray();
    }

    public ListeningRecord? Find(UserId userId, VoiceId voiceId)
    {
        lock (_gate)
            return _listening.GetValueOrDefault(new ListeningRecordId(userId, voiceId));
    }

    public PlaySession? Find(PlaySessionId sessionId)
    {
        lock (_gate)
            return _sessions.GetValueOrDefault(sessionId.Value);
    }

    public Favorite? Find(FavoriteId favoriteId)
    {
        lock (_gate)
            return _favorites.GetValueOrDefault(favoriteId);
    }

    public Playlist? Find(PlaylistId playlistId)
    {
        lock (_gate)
            return _playlists.GetValueOrDefault(playlistId);
    }

    public Download? Find(DownloadId downloadId)
    {
        lock (_gate)
            return _downloads.GetValueOrDefault(downloadId);
    }

    public StoreProduct? Find(StoreProductId storeProductId)
    {
        lock (_gate)
            return _storeProducts.GetValueOrDefault(storeProductId);
    }

    public IReadOnlyList<Playlist> ListPlaylistsByUser(UserId userId)
    {
        lock (_gate)
            return _playlists.Values.Where(p => p.UserId == userId).ToArray();
    }

    public IReadOnlyList<Download> ListDownloadsByUser(UserId userId, string? status = null)
    {
        lock (_gate)
        {
            var query = _downloads.Values.Where(d => d.UserId == userId);
            if (!string.IsNullOrEmpty(status))
                query = query.Where(d => d.Status == status);
            return query.ToArray();
        }
    }

    public StoreProduct? FindStoreProductByPageId(Guid pageId)
    {
        lock (_gate)
            return _storeProducts.Values.FirstOrDefault(p => p.PageId == pageId);
    }

    public IReadOnlyList<ListeningRecord> List(UserId userId, IReadOnlyCollection<VoiceId> voiceIds)
    {
        var wanted = voiceIds.Select(id => id.Value).ToHashSet();
        lock (_gate)
        {
            return _listening.Values
                .Where(record => record.UserId == userId && wanted.Contains(record.VoiceId.Value))
                .ToArray();
        }
    }

    public IReadOnlyList<ListeningRecord> ListByUser(UserId userId)
    {
        lock (_gate)
        {
            return _listening.Values.Where(record => record.UserId == userId).ToArray();
        }
    }

    public int CountSessionsByUser(UserId userId)
    {
        lock (_gate)
        {
            return _sessions.Values.Count(session => session.UserId == userId && session.Counted);
        }
    }

    private void Stage(Func<bool>? conflicts, EngagementInsertTarget? target, Action commit)
    {
        lock (_gate)
            _pending.Add(new PendingChange(conflicts, target, commit));
    }

    private sealed class PendingChange(Func<bool>? conflicts, EngagementInsertTarget? target, Action commit)
    {
        public bool Conflicts() => conflicts?.Invoke() == true;

        public EngagementInsertTarget Target =>
            target ?? throw new InvalidOperationException("An update cannot lose an insert race.");

        public void Commit() => commit();
    }
}

public sealed class MemoryReceipts(EngagementMemory memory) : IScanReceiptRepository
{
    public Task AddAsync(ScanReceipt receipt, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Insert(receipt);
        return Task.CompletedTask;
    }

    public Task<ScanReceipt?> GetAsync(ScanId scanId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.Find(scanId));
    }
}

public sealed class MemoryRelationships(EngagementMemory memory) : IUserPageRelationshipRepository
{
    public Task AddAsync(UserPageRelationship relationship, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Insert(relationship);
        return Task.CompletedTask;
    }

    public Task<UserPageRelationship?> GetAsync(UserId userId, PageId pageId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.Find(userId, pageId));
    }

    public Task<List<UserPageRelationship>> GetFollowedByUserAsync(UserId userId, int limit = 20, int offset = 0, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        var relationships = memory.FindByUser(userId);
        return Task.FromResult(relationships.Skip(offset).Take(limit).ToList());
    }

    public Task UpdateAsync(UserPageRelationship relationship, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Update(relationship);
        return Task.CompletedTask;
    }
}

public sealed class MemoryListening(EngagementMemory memory) : IListeningRecordRepository
{
    public Task AddAsync(ListeningRecord listeningRecord, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Insert(listeningRecord);
        return Task.CompletedTask;
    }

    public Task<ListeningRecord?> GetAsync(UserId userId, VoiceId voiceId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.Find(userId, voiceId));
    }

    public Task<IReadOnlyList<ListeningRecord>> ListAsync(
        UserId userId,
        IReadOnlyCollection<VoiceId> voiceIds,
        CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.List(userId, voiceIds));
    }

    public Task UpdateAsync(ListeningRecord listeningRecord, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Update(listeningRecord);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<ListeningRecord>> ListByUserAsync(UserId userId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.ListByUser(userId));
    }
}

public sealed class MemorySessions(EngagementMemory memory) : IPlaySessionRepository
{
    public Task AddAsync(PlaySession session, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Insert(session);
        return Task.CompletedTask;
    }

    public Task<PlaySession?> GetAsync(PlaySessionId playSessionId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.Find(playSessionId));
    }

    public Task UpdateAsync(PlaySession session, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Update(session);
        return Task.CompletedTask;
    }

    public Task<int> CountByUserAsync(UserId userId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.CountSessionsByUser(userId));
    }
}

public sealed class MemoryFavorites(EngagementMemory memory) : IFavoriteRepository
{
    public Task AddAsync(Favorite favorite, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Insert(favorite);
        return Task.CompletedTask;
    }

    public Task<Favorite?> GetAsync(UserId userId, PageId pageId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
            return Task.FromResult(memory._favorites.Values.FirstOrDefault(f => f.UserId == userId && f.PageId == pageId));
    }

    public Task<List<Favorite>> GetByUserAsync(UserId userId, int limit = 20, int offset = 0, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
        {
            var favorites = memory._favorites.Values
                .Where(f => f.UserId == userId)
                .OrderByDescending(f => f.CreatedAt)
                .Skip(offset)
                .Take(limit)
                .ToList();
            return Task.FromResult(favorites);
        }
    }

    public Task RemoveAsync(Favorite favorite, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
            memory._favorites.Remove(favorite.Id);
        return Task.CompletedTask;
    }

    public Task<bool> ExistsAsync(UserId userId, PageId pageId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
            return Task.FromResult(memory._favorites.Values.Any(f => f.UserId == userId && f.PageId == pageId));
    }
}

public sealed class MemoryPlaylists(EngagementMemory memory) : IPlaylistRepository
{
    public Task AddAsync(Playlist playlist, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Insert(playlist);
        return Task.CompletedTask;
    }

    public Task<Playlist?> GetAsync(PlaylistId playlistId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.Find(playlistId));
    }

    public Task<Playlist?> GetByUserAsync(UserId userId, PlaylistId playlistId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
            return Task.FromResult(memory._playlists.Values.FirstOrDefault(p => p.Id == playlistId && p.UserId == userId));
    }

    public Task<List<Playlist>> GetByUserAsync(UserId userId, int limit = 20, int offset = 0, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
        {
            var playlists = memory._playlists.Values
                .Where(p => p.UserId == userId)
                .OrderByDescending(p => p.CreatedAt)
                .Skip(offset)
                .Take(limit)
                .ToList();
            return Task.FromResult(playlists);
        }
    }

    public Task UpdateAsync(Playlist playlist, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Update(playlist);
        return Task.CompletedTask;
    }

    public Task RemoveAsync(Playlist playlist, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
            memory._playlists.Remove(playlist.Id);
        return Task.CompletedTask;
    }
}

public sealed class MemoryDownloads(EngagementMemory memory) : IDownloadRepository
{
    public Task AddAsync(Download download, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Insert(download);
        return Task.CompletedTask;
    }

    public Task<Download?> GetAsync(UserId userId, Guid voiceId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
            return Task.FromResult(memory._downloads.Values.FirstOrDefault(d => d.UserId == userId && d.VoiceId == voiceId));
    }

    public Task<Download?> GetByIdAsync(DownloadId downloadId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(memory.Find(downloadId));
    }

    public Task<List<Download>> GetByUserAsync(UserId userId, string? status = null, int limit = 20, int offset = 0, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
        {
            var query = memory._downloads.Values.Where(d => d.UserId == userId);
            if (!string.IsNullOrEmpty(status))
                query = query.Where(d => d.Status == status);
            var downloads = query
                .OrderByDescending(d => d.RequestedAt)
                .Skip(offset)
                .Take(limit)
                .ToList();
            return Task.FromResult(downloads);
        }
    }

    public Task UpdateAsync(Download download, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Update(download);
        return Task.CompletedTask;
    }
}

public sealed class MemoryStore(EngagementMemory memory) : IStoreRepository
{
    public Task<StoreProduct?> GetByPageIdAsync(Guid pageId, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        lock (memory.SyncRoot)
            return Task.FromResult(memory._storeProducts.Values.FirstOrDefault(p => p.PageId == pageId));
    }

    public Task AddAsync(StoreProduct storeProduct, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Insert(storeProduct);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(StoreProduct storeProduct, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        memory.Update(storeProduct);
        return Task.CompletedTask;
    }
}
