using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Downloads.UseCases.CompleteDownload;

public sealed record CompleteDownloadRequest(UserId UserId, Guid VoiceId);