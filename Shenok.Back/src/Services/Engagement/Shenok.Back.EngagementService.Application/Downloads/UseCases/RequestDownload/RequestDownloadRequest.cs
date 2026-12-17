using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Downloads.UseCases.RequestDownload;

public sealed record RequestDownloadRequest(UserId UserId, Guid VoiceId);