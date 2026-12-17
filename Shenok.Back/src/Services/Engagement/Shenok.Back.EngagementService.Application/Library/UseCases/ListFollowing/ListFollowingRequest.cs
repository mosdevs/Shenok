using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Library.UseCases.ListFollowing;

public sealed record ListFollowingRequest(UserId UserId, int Limit = 20, int Offset = 0);