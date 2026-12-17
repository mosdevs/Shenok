using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Playlists.UseCases.CreatePlaylist;

public sealed record CreatePlaylistRequest(Guid UserId, string Name, IReadOnlyList<Guid> VoiceIds);

public sealed class CreatePlaylistValidator : AbstractValidator<CreatePlaylistRequest>
{
    public CreatePlaylistValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.VoiceIds).NotNull();
    }
}

public sealed class CreatePlaylistUseCase(IEngagementGateway engagement) : IUseCase<CreatePlaylistRequest, CreatePlaylistResponse>
{
    public async Task<CreatePlaylistResponse> ExecuteAsync(CreatePlaylistRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return await engagement.CreatePlaylistAsync(request.UserId, request.Name, request.VoiceIds, cancellationToken);
    }
}