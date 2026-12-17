using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Favorites.UseCases.ListFavorites;

public sealed record FavoriteItem(Guid PageId, DateTimeOffset CreatedAt);

public sealed class ListFavoritesValidator : AbstractValidator<ListFavoritesRequest>
{
    public ListFavoritesValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Limit).GreaterThan(0).LessThanOrEqualTo(100);
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
    }
}

public sealed class ListFavoritesUseCase(IFavoriteRepository favorites) : IUseCase<ListFavoritesRequest, IReadOnlyList<FavoriteItem>>
{
    public async Task<IReadOnlyList<FavoriteItem>> ExecuteAsync(ListFavoritesRequest request, CancellationToken cancellationToken)
    {
        var items = await favorites.GetByUserAsync(request.UserId, request.Limit, request.Offset, cancellationToken);
        return items.Select(f => new FavoriteItem(f.PageId.Value, f.CreatedAt)).ToList();
    }
}