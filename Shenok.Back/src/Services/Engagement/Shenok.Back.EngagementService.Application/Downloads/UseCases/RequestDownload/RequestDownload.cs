using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Downloads;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Downloads.UseCases.RequestDownload;

public sealed record DownloadItem(Guid Id, Guid VoiceId, string Status, DateTimeOffset RequestedAt, DateTimeOffset? CompletedAt);

public sealed class RequestDownloadValidator : AbstractValidator<RequestDownloadRequest>
{
    public RequestDownloadValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.VoiceId).NotEmpty();
    }
}

public sealed class RequestDownloadUseCase(IDownloadRepository downloads, IUnitOfWork unitOfWork)
    : IUseCase<RequestDownloadRequest, DownloadItem>
{
    public async Task<DownloadItem> ExecuteAsync(RequestDownloadRequest request, CancellationToken cancellationToken)
    {
        var existing = await downloads.GetAsync(request.UserId, request.VoiceId, cancellationToken);
        if (existing is not null)
        {
            return new DownloadItem(existing.Id.Value, existing.VoiceId, existing.Status, existing.RequestedAt, existing.CompletedAt);
        }

        var download = Download.Create(request.UserId, request.VoiceId);
        await downloads.AddAsync(download, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new DownloadItem(download.Id.Value, download.VoiceId, download.Status, download.RequestedAt, download.CompletedAt);
    }
}
