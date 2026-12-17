using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Downloads.UseCases.ListDownloads;

public sealed record ListDownloadsRequest(UserId UserId, string? Status = null, int Limit = 20, int Offset = 0);