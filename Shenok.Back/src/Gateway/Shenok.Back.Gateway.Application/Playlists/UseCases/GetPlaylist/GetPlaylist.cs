using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Playlists.UseCases.GetPlaylist;

public sealed record GetPlaylistRequest(Guid UserId, Guid PlaylistId);

public sealed record GetPlaylistResponse(PlaylistDetail? Playlist);

public sealed class GetPlaylistValidator : AbstractValidator<GetPlaylistRequest>
{
    public GetPlaylistValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PlaylistId).NotEmpty();
    }
}

public sealed class GetPlaylistUseCase(IEngagementGateway engagement) : IUseCase<GetPlaylistRequest, GetPlaylistResponse>
{
    public async Task<GetPlaylistResponse> ExecuteAsync(GetPlaylistRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var playlist = await engagement.GetPlaylistAsync(request.UserId, request.PlaylistId, cancellationToken);
        return new GetPlaylistResponse(playlist);
    }
}