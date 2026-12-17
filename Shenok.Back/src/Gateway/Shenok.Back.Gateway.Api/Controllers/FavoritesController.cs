using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Gateway.Api.Http;
using Shenok.Back.Gateway.Application.Common;
using Shenok.Back.Gateway.Application.Favorites.UseCases.AddFavorite;
using Shenok.Back.Gateway.Application.Favorites.UseCases.GetFavorites;
using Shenok.Back.Gateway.Application.Favorites.UseCases.RemoveFavorite;

namespace Shenok.Back.Gateway.Api.Controllers;

[ApiController]
[Route("favorites")]
public sealed class FavoritesController(
    GetFavoritesUseCase getFavorites,
    AddFavoriteUseCase addFavorite,
    RemoveFavoriteUseCase removeFavorite) : ControllerBase
{
    [HttpGet]
    public Task<IActionResult> Get(
        [FromQuery] int limit = 20,
        [FromQuery] int offset = 0,
        CancellationToken cancellationToken = default) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetFavoritesRequest(GatewayCaller.RequireUserId(User), limit, offset),
            (request, token) => getFavorites.ExecuteAsync(request, token),
            cancellationToken);

    [HttpPost]
    public Task<IActionResult> Add(
        [FromBody] AddFavoriteBody body,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new AddFavoriteRequest(GatewayCaller.RequireUserId(User), body.PageId),
            (request, token) => addFavorite.ExecuteAsync(request, token),
            cancellationToken);

    [HttpDelete("{pageId:guid}")]
    public Task<IActionResult> Remove(
        Guid pageId,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new RemoveFavoriteRequest(GatewayCaller.RequireUserId(User), pageId),
            (request, token) => removeFavorite.ExecuteAsync(request, token),
            cancellationToken);
}

public sealed record AddFavoriteBody(Guid PageId);