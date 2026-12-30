using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Downloads;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Downloads.UseCases.ListDownloads;

public sealed record DownloadItem(Guid Id, Guid VoiceId, string? Title, string Status, DateTimeOffset RequestedAt, DateTimeOffset? CompletedAt);

public sealed class ListDownloadsValidator : AbstractValidator<ListDownloadsRequest>
{
    public ListDownloadsValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Limit).GreaterThan(0).LessThanOrEqualTo(100);
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
    }
}

public sealed class ListDownloadsUseCase(IDownloadRepository downloads) : IUseCase<ListDownloadsRequest, IReadOnlyList<DownloadItem>>
{
    public async Task<IReadOnlyList<DownloadItem>> ExecuteAsync(ListDownloadsRequest request, CancellationToken cancellationToken)
    {
        var items = await downloads.GetByUserAsync(request.UserId, request.Status, request.Limit, request.Offset, cancellationToken);
        return items.Select(d => new DownloadItem(d.Id.Value, d.VoiceId, null, d.Status, d.RequestedAt, d.CompletedAt)).ToList();
    }
}
