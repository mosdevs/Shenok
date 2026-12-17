using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Api.Shared.Security;
using Shenok.Back.EngagementService.Api.Http;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.CreatePlaylist;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.DeletePlaylist;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.GetPlaylist;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.ListPlaylists;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.RenamePlaylist;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.ReplacePlaylistVoices;
using Shenok.Back.EngagementService.Domain.Aggregates.Playlists;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;

namespace Shenok.Back.EngagementService.Api.Controllers;

[ApiController]
[Route("playlists")]
[InternalService]
public sealed class PlaylistsController(
    CreatePlaylistUseCase createPlaylist,
    ListPlaylistsUseCase listPlaylists,
    GetPlaylistUseCase getPlaylist,
    RenamePlaylistUseCase renamePlaylist,
    ReplacePlaylistVoicesUseCase replacePlaylistVoices,
    DeletePlaylistUseCase deletePlaylist,
    ICallerContextAccessor caller) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<PlaylistSummary>> Get(
        [FromQuery] int limit = 20,
        [FromQuery] int offset = 0,
        CancellationToken cancellationToken = default) =>
        listPlaylists.ExecuteAsync(
            new ListPlaylistsRequest(UserId.From(caller.GetRequired().UserId), limit, offset),
            cancellationToken);

    [HttpPost]
    public Task<CreatePlaylistResponse> Create(
        [FromBody] CreatePlaylistBody body,
        CancellationToken cancellationToken) =>
        createPlaylist.ExecuteAsync(
            new CreatePlaylistRequest(UserId.From(caller.GetRequired().UserId), body.Name, body.VoiceIds),
            cancellationToken);

    [HttpGet("{playlistId:guid}")]
    public Task<PlaylistDetail?> GetById(
        Guid playlistId,
        CancellationToken cancellationToken) =>
        getPlaylist.ExecuteAsync(
            new GetPlaylistRequest(UserId.From(caller.GetRequired().UserId), PlaylistId.From(playlistId)),
            cancellationToken);

    [HttpPut("{playlistId:guid}")]
    public Task<IActionResult> Rename(
        Guid playlistId,
        [FromBody] RenamePlaylistBody body,
        CancellationToken cancellationToken) =>
        UseCaseHttp.OkAsync(
            HttpContext,
            new RenamePlaylistRequest(UserId.From(caller.GetRequired().UserId), PlaylistId.From(playlistId), body.Name),
            (request, token) => renamePlaylist.ExecuteAsync(request, token),
            cancellationToken);

    [HttpPut("{playlistId:guid}/voices")]
    public Task<IActionResult> ReplaceVoices(
        Guid playlistId,
        [FromBody] ReplacePlaylistVoicesBody body,
        CancellationToken cancellationToken) =>
        UseCaseHttp.OkAsync(
            HttpContext,
            new ReplacePlaylistVoicesRequest(UserId.From(caller.GetRequired().UserId), PlaylistId.From(playlistId), body.VoiceIds),
            (request, token) => replacePlaylistVoices.ExecuteAsync(request, token),
            cancellationToken);

    [HttpDelete("{playlistId:guid}")]
    public Task<IActionResult> Delete(
        Guid playlistId,
        CancellationToken cancellationToken) =>
        UseCaseHttp.OkAsync(
            HttpContext,
            new DeletePlaylistRequest(UserId.From(caller.GetRequired().UserId), PlaylistId.From(playlistId)),
            (request, token) => deletePlaylist.ExecuteAsync(request, token),
            cancellationToken);
}

public sealed record CreatePlaylistBody(string Name, IReadOnlyList<Guid> VoiceIds);
public sealed record RenamePlaylistBody(string Name);
public sealed record ReplacePlaylistVoicesBody(IReadOnlyList<Guid> VoiceIds);