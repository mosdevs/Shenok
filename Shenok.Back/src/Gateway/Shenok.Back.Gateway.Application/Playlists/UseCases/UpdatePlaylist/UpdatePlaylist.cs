using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Playlists.UseCases.UpdatePlaylist;

public sealed record UpdatePlaylistRequest(Guid UserId, Guid PlaylistId, string Name);

public sealed class UpdatePlaylistValidator : AbstractValidator<UpdatePlaylistRequest>
{
    public UpdatePlaylistValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PlaylistId).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
    }
}

public sealed class UpdatePlaylistUseCase(IEngagementGateway engagement) : IUseCase<UpdatePlaylistRequest>
{
    public async Task ExecuteAsync(UpdatePlaylistRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await engagement.UpdatePlaylistAsync(request.UserId, request.PlaylistId, request.Name, cancellationToken);
    }
}