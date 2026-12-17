using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.RenamePlaylist;

public sealed record RenamePlaylistRequest(UserId UserId, PlaylistId PlaylistId, string Name);