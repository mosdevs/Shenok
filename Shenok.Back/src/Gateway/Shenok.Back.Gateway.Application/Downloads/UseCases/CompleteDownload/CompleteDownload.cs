using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Downloads.UseCases.CompleteDownload;

public sealed record CompleteDownloadRequest(Guid UserId, Guid VoiceId);

public sealed record CompleteDownloadResponse(DownloadItem Download);

public sealed class CompleteDownloadValidator : AbstractValidator<CompleteDownloadRequest>
{
    public CompleteDownloadValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.VoiceId).NotEmpty();
    }
}

public sealed class CompleteDownloadUseCase(IEngagementGateway engagement) : IUseCase<CompleteDownloadRequest, CompleteDownloadResponse>
{
    public async Task<CompleteDownloadResponse> ExecuteAsync(CompleteDownloadRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var download = await engagement.CompleteDownloadAsync(request.UserId, request.VoiceId, cancellationToken);
        return new CompleteDownloadResponse(download);
    }
}