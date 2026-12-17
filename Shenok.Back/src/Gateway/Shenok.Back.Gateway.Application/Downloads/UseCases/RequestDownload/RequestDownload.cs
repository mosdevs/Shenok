using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Downloads.UseCases.RequestDownload;

public sealed record RequestDownloadRequest(Guid UserId, Guid VoiceId);

public sealed record RequestDownloadResponse(DownloadItem Download);

public sealed class RequestDownloadValidator : AbstractValidator<RequestDownloadRequest>
{
    public RequestDownloadValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.VoiceId).NotEmpty();
    }
}

public sealed class RequestDownloadUseCase(IEngagementGateway engagement) : IUseCase<RequestDownloadRequest, RequestDownloadResponse>
{
    public async Task<RequestDownloadResponse> ExecuteAsync(RequestDownloadRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var download = await engagement.RequestDownloadAsync(request.UserId, request.VoiceId, cancellationToken);
        return new RequestDownloadResponse(download);
    }
}