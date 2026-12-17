using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Domain.Repositories;

public interface IPlaylistRepository
{
    Task<Playlist?> GetAsync(PlaylistId playlistId, CancellationToken ct = default);
    Task<Playlist?> GetByUserAsync(UserId userId, PlaylistId playlistId, CancellationToken ct = default);
    Task<List<Playlist>> GetByUserAsync(UserId userId, int limit = 20, int offset = 0, CancellationToken ct = default);
    Task AddAsync(Playlist playlist, CancellationToken ct = default);
    Task UpdateAsync(Playlist playlist, CancellationToken ct = default);
    Task RemoveAsync(Playlist playlist, CancellationToken ct = default);
}