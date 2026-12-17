using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.DeletePlaylist;

public sealed record DeletePlaylistRequest(UserId UserId, PlaylistId PlaylistId);