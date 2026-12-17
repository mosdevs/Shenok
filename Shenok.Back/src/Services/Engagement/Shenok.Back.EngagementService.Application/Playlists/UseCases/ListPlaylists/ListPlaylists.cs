using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.ListPlaylists;

public sealed record PlaylistSummary(PlaylistId Id, string Name, int VoiceCount, DateTimeOffset UpdatedAt);

public sealed class ListPlaylistsUseCase(IPlaylistRepository playlists) : IUseCase<ListPlaylistsRequest, IReadOnlyList<PlaylistSummary>>
{
    public async Task<IReadOnlyList<PlaylistSummary>> ExecuteAsync(ListPlaylistsRequest request, CancellationToken cancellationToken)
    {
        var items = await playlists.GetByUserAsync(request.UserId, request.Limit, request.Offset, cancellationToken);
        return items.Select(p => new PlaylistSummary(p.Id, p.Name, p.VoiceIds.Count, p.UpdatedAt)).ToList();
    }
}