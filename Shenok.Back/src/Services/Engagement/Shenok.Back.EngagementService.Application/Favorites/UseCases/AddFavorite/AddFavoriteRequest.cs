using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Application.Favorites.UseCases.AddFavorite;

public sealed record AddFavoriteRequest(UserId UserId, PageId PageId);