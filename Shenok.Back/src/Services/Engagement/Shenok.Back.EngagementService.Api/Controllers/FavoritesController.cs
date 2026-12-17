using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Api.Shared.Security;
using Shenok.Back.EngagementService.Api.Http;
using Shenok.Back.EngagementService.Application.Favorites.UseCases.AddFavorite;
using Shenok.Back.EngagementService.Application.Favorites.UseCases.ListFavorites;
using Shenok.Back.EngagementService.Application.Favorites.UseCases.RemoveFavorite;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;

namespace Shenok.Back.EngagementService.Api.Controllers;

[ApiController]
[Route("favorites")]
[InternalService]
public sealed class FavoritesController(
    AddFavoriteUseCase addFavorite,
    ListFavoritesUseCase listFavorites,
    RemoveFavoriteUseCase removeFavorite,
    ICallerContextAccessor caller) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<FavoriteItem>> Get(
        [FromQuery] int limit = 20,
        [FromQuery] int offset = 0,
        CancellationToken cancellationToken = default) =>
        listFavorites.ExecuteAsync(
            new ListFavoritesRequest(UserId.From(caller.GetRequired().UserId), limit, offset),
            cancellationToken);

    [HttpPost]
    public Task<IActionResult> Add(
        [FromBody] AddFavoriteBody body,
        CancellationToken cancellationToken) =>
        UseCaseHttp.OkAsync(
            HttpContext,
            new AddFavoriteRequest(UserId.From(caller.GetRequired().UserId), PageId.From(body.PageId)),
            (request, token) => addFavorite.ExecuteAsync(request, token),
            cancellationToken);

    [HttpDelete("{pageId:guid}")]
    public Task<IActionResult> Remove(
        Guid pageId,
        CancellationToken cancellationToken) =>
        UseCaseHttp.OkAsync(
            HttpContext,
            new RemoveFavoriteRequest(UserId.From(caller.GetRequired().UserId), PageId.From(pageId)),
            (request, token) => removeFavorite.ExecuteAsync(request, token),
            cancellationToken);
}

public sealed record AddFavoriteBody(Guid PageId);