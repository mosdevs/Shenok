using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Playlists.UseCases.DeletePlaylist;

public sealed record DeletePlaylistRequest(Guid UserId, Guid PlaylistId);

public sealed class DeletePlaylistValidator : AbstractValidator<DeletePlaylistRequest>
{
    public DeletePlaylistValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PlaylistId).NotEmpty();
    }
}

public sealed class DeletePlaylistUseCase(IEngagementGateway engagement) : IUseCase<DeletePlaylistRequest>
{
    public async Task ExecuteAsync(DeletePlaylistRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await engagement.DeletePlaylistAsync(request.UserId, request.PlaylistId, cancellationToken);
    }
}