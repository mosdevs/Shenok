using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.DeletePlaylist;

public sealed class DeletePlaylistValidator : AbstractValidator<DeletePlaylistRequest>
{
    public DeletePlaylistValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PlaylistId).NotEmpty();
    }
}

public sealed class DeletePlaylistUseCase(IPlaylistRepository playlists, IUnitOfWork unitOfWork)
    : IUseCase<DeletePlaylistRequest, Unit>
{
    public async Task<Unit> ExecuteAsync(DeletePlaylistRequest request, CancellationToken cancellationToken)
    {
        var playlist = await playlists.GetByUserAsync(request.UserId, request.PlaylistId, cancellationToken);
        if (playlist is not null)
        {
            await playlists.RemoveAsync(playlist, cancellationToken);
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        return Unit.Value;
    }
}