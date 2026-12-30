using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.CreatePlaylist;

public sealed record CreatePlaylistResponse(Guid PlaylistId);

public sealed class CreatePlaylistValidator : AbstractValidator<CreatePlaylistRequest>
{
    public CreatePlaylistValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.VoiceIds).NotNull();
    }
}

public sealed class CreatePlaylistUseCase(IPlaylistRepository playlists, IUnitOfWork unitOfWork)
    : IUseCase<CreatePlaylistRequest, CreatePlaylistResponse>
{
    public async Task<CreatePlaylistResponse> ExecuteAsync(CreatePlaylistRequest request, CancellationToken cancellationToken)
    {
        var playlist = Playlist.Create(request.UserId, request.Name, request.VoiceIds);
        await playlists.AddAsync(playlist, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return new CreatePlaylistResponse(playlist.Id.Value);
    }
}
