using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.ReplacePlaylistVoices;

public sealed record ReplacePlaylistVoicesRequest(UserId UserId, PlaylistId PlaylistId, IReadOnlyList<Guid> VoiceIds);