using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Application.Abstractions.Exceptions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Playlists.UseCases.GetPlaylist;

public sealed record PlaylistDetail(Guid Id, string Name, IReadOnlyList<Guid> VoiceIds, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);

public sealed class GetPlaylistValidator : AbstractValidator<GetPlaylistRequest>
{
    public GetPlaylistValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PlaylistId).NotEmpty();
    }
}

public sealed class GetPlaylistUseCase(IPlaylistRepository playlists) : IUseCase<GetPlaylistRequest, PlaylistDetail?>
{
    public async Task<PlaylistDetail?> ExecuteAsync(GetPlaylistRequest request, CancellationToken cancellationToken)
    {
        var playlist = await playlists.GetByUserAsync(request.UserId, request.PlaylistId, cancellationToken);
        if (playlist is null)
            throw new NotFoundException("فهرست شنیدنی پیدا نشد.");
        return new PlaylistDetail(playlist.Id.Value, playlist.Name, playlist.VoiceIds, playlist.CreatedAt, playlist.UpdatedAt);
    }
}
