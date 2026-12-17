using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Favorites.UseCases.RemoveFavorite;

public sealed record RemoveFavoriteRequest(UserId UserId, PageId PageId);