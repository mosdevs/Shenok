using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Favorites.UseCases.ListFavorites;

public sealed record ListFavoritesRequest(UserId UserId, int Limit = 20, int Offset = 0);