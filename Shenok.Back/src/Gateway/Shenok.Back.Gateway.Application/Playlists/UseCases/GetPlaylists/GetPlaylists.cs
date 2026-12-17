using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Playlists.UseCases.GetPlaylists;

public sealed record GetPlaylistsRequest(Guid UserId, int Limit = 20, int Offset = 0);

public sealed record GetPlaylistsResponse(IReadOnlyList<PlaylistSummary> Items);

public sealed class GetPlaylistsValidator : AbstractValidator<GetPlaylistsRequest>
{
    public GetPlaylistsValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Limit).InclusiveBetween(1, 100);
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
    }
}

public sealed class GetPlaylistsUseCase(IEngagementGateway engagement) : IUseCase<GetPlaylistsRequest, GetPlaylistsResponse>
{
    public async Task<GetPlaylistsResponse> ExecuteAsync(GetPlaylistsRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var items = await engagement.GetPlaylistsAsync(request.UserId, request.Limit, request.Offset, cancellationToken);
        return new GetPlaylistsResponse(items);
    }
}