using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.RenamePlaylist;

public sealed class RenamePlaylistValidator : AbstractValidator<RenamePlaylistRequest>
{
    public RenamePlaylistValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PlaylistId).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
    }
}

public sealed class RenamePlaylistUseCase(IPlaylistRepository playlists, IUnitOfWork unitOfWork)
    : IUseCase<RenamePlaylistRequest, Unit>
{
    public async Task<Unit> ExecuteAsync(RenamePlaylistRequest request, CancellationToken cancellationToken)
    {
        var playlist = await playlists.GetByUserAsync(request.UserId, request.PlaylistId, cancellationToken);
        if (playlist is null)
            return Unit.Value;

        playlist.Rename(request.Name);
        await playlists.UpdateAsync(playlist, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Unit.Value;
    }
}