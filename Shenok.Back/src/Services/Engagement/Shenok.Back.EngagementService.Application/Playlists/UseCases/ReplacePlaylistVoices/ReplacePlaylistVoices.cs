using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.ReplacePlaylistVoices;

public sealed class ReplacePlaylistVoicesValidator : AbstractValidator<ReplacePlaylistVoicesRequest>
{
    public ReplacePlaylistVoicesValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PlaylistId).NotEmpty();
        RuleFor(x => x.VoiceIds).NotNull();
    }
}

public sealed class ReplacePlaylistVoicesUseCase(IPlaylistRepository playlists, IUnitOfWork unitOfWork)
    : IUseCase<ReplacePlaylistVoicesRequest, Unit>
{
    public async Task<Unit> ExecuteAsync(ReplacePlaylistVoicesRequest request, CancellationToken cancellationToken)
    {
        var playlist = await playlists.GetByUserAsync(request.UserId, request.PlaylistId, cancellationToken);
        if (playlist is null)
            return Unit.Value;

        playlist.ReplaceVoices(request.VoiceIds);
        await playlists.UpdateAsync(playlist, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Unit.Value;
    }
}