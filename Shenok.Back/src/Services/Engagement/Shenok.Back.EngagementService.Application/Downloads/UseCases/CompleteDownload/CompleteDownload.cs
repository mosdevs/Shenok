using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Application.Abstractions.Exceptions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Downloads;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Downloads.UseCases.CompleteDownload;

public sealed record DownloadItem(Guid Id, Guid VoiceId, string? Title, string Status, DateTimeOffset RequestedAt, DateTimeOffset? CompletedAt);

public sealed class CompleteDownloadValidator : AbstractValidator<CompleteDownloadRequest>
{
    public CompleteDownloadValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.VoiceId).NotEmpty();
    }
}

public sealed class CompleteDownloadUseCase(IDownloadRepository downloads, IUnitOfWork unitOfWork)
    : IUseCase<CompleteDownloadRequest, DownloadItem>
{
    public async Task<DownloadItem> ExecuteAsync(CompleteDownloadRequest request, CancellationToken cancellationToken)
    {
        var download = await downloads.GetAsync(request.UserId, request.VoiceId, cancellationToken);
        if (download is null)
            throw new UnavailableException("Download request not found.");

        download.Complete();
        await downloads.UpdateAsync(download, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new DownloadItem(download.Id.Value, download.VoiceId, null, download.Status, download.RequestedAt, download.CompletedAt);
    }
}
