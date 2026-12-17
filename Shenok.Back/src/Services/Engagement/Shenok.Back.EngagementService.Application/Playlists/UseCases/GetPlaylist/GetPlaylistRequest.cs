using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.GetPlaylist;

public sealed record GetPlaylistRequest(UserId UserId, PlaylistId PlaylistId);