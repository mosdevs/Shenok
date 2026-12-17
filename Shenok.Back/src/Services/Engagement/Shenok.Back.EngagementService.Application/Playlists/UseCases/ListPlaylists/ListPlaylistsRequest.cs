using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.ListPlaylists;

public sealed record ListPlaylistsRequest(UserId UserId, int Limit = 20, int Offset = 0);