using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.CreatePlaylist;

public sealed record CreatePlaylistRequest(UserId UserId, string Name, IReadOnlyList<Guid> VoiceIds);