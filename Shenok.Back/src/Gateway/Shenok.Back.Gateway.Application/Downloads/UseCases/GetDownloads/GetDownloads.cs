using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Downloads.UseCases.GetDownloads;

public sealed record GetDownloadsRequest(Guid UserId, string? Status = null, int Limit = 20, int Offset = 0);

public sealed record GetDownloadsResponse(IReadOnlyList<DownloadItem> Items);

public sealed class GetDownloadsValidator : AbstractValidator<GetDownloadsRequest>
{
    public GetDownloadsValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Limit).InclusiveBetween(1, 100);
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
    }
}

public sealed class GetDownloadsUseCase(IEngagementGateway engagement) : IUseCase<GetDownloadsRequest, GetDownloadsResponse>
{
    public async Task<GetDownloadsResponse> ExecuteAsync(GetDownloadsRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var items = await engagement.GetDownloadsAsync(request.UserId, request.Status, request.Limit, request.Offset, cancellationToken);
        return new GetDownloadsResponse(items);
    }
}