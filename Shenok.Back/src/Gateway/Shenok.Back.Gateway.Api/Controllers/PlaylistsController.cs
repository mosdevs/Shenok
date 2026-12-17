using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Gateway.Api.Http;
using Shenok.Back.Gateway.Application.Common;
using Shenok.Back.Gateway.Application.Playlists.UseCases.CreatePlaylist;
using Shenok.Back.Gateway.Application.Playlists.UseCases.DeletePlaylist;
using Shenok.Back.Gateway.Application.Playlists.UseCases.GetPlaylist;
using Shenok.Back.Gateway.Application.Playlists.UseCases.GetPlaylists;
using Shenok.Back.Gateway.Application.Playlists.UseCases.ReplacePlaylistVoices;
using Shenok.Back.Gateway.Application.Playlists.UseCases.UpdatePlaylist;

namespace Shenok.Back.Gateway.Api.Controllers;

[ApiController]
[Route("playlists")]
public sealed class PlaylistsController(
    GetPlaylistsUseCase getPlaylists,
    CreatePlaylistUseCase createPlaylist,
    GetPlaylistUseCase getPlaylist,
    UpdatePlaylistUseCase updatePlaylist,
    ReplacePlaylistVoicesUseCase replacePlaylistVoices,
    DeletePlaylistUseCase deletePlaylist) : ControllerBase
{
    [HttpGet]
    public Task<IActionResult> Get(
        [FromQuery] int limit = 20,
        [FromQuery] int offset = 0,
        CancellationToken cancellationToken = default) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetPlaylistsRequest(GatewayCaller.RequireUserId(User), limit, offset),
            (request, token) => getPlaylists.ExecuteAsync(request, token),
            cancellationToken);

    [HttpPost]
    public Task<IActionResult> Create(
        [FromBody] CreatePlaylistBody body,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new CreatePlaylistRequest(GatewayCaller.RequireUserId(User), body.Name, body.VoiceIds),
            (request, token) => createPlaylist.ExecuteAsync(request, token),
            cancellationToken);

    [HttpGet("{playlistId:guid}")]
    public Task<IActionResult> GetById(
        Guid playlistId,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetPlaylistRequest(GatewayCaller.RequireUserId(User), playlistId),
            (request, token) => getPlaylist.ExecuteAsync(request, token),
            cancellationToken);

    [HttpPut("{playlistId:guid}")]
    public Task<IActionResult> Update(
        Guid playlistId,
        [FromBody] UpdatePlaylistBody body,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new UpdatePlaylistRequest(GatewayCaller.RequireUserId(User), playlistId, body.Name),
            (request, token) => updatePlaylist.ExecuteAsync(request, token),
            cancellationToken);

    [HttpPut("{playlistId:guid}/voices")]
    public Task<IActionResult> ReplaceVoices(
        Guid playlistId,
        [FromBody] ReplacePlaylistVoicesBody body,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new ReplacePlaylistVoicesRequest(GatewayCaller.RequireUserId(User), playlistId, body.VoiceIds),
            (request, token) => replacePlaylistVoices.ExecuteAsync(request, token),
            cancellationToken);

    [HttpDelete("{playlistId:guid}")]
    public Task<IActionResult> Delete(
        Guid playlistId,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new DeletePlaylistRequest(GatewayCaller.RequireUserId(User), playlistId),
            (request, token) => deletePlaylist.ExecuteAsync(request, token),
            cancellationToken);
}

public sealed record CreatePlaylistBody(string Name, IReadOnlyList<Guid> VoiceIds);
public sealed record UpdatePlaylistBody(string Name);
public sealed record ReplacePlaylistVoicesBody(IReadOnlyList<Guid> VoiceIds);