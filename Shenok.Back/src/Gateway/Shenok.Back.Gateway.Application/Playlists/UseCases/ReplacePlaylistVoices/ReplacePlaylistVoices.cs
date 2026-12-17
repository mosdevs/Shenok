using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Playlists.UseCases.ReplacePlaylistVoices;

public sealed record ReplacePlaylistVoicesRequest(Guid UserId, Guid PlaylistId, IReadOnlyList<Guid> VoiceIds);

public sealed class ReplacePlaylistVoicesValidator : AbstractValidator<ReplacePlaylistVoicesRequest>
{
    public ReplacePlaylistVoicesValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PlaylistId).NotEmpty();
        RuleFor(x => x.VoiceIds).NotNull();
    }
}

public sealed class ReplacePlaylistVoicesUseCase(IEngagementGateway engagement) : IUseCase<ReplacePlaylistVoicesRequest>
{
    public async Task ExecuteAsync(ReplacePlaylistVoicesRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await engagement.ReplacePlaylistVoicesAsync(request.UserId, request.PlaylistId, request.VoiceIds, cancellationToken);
    }
}