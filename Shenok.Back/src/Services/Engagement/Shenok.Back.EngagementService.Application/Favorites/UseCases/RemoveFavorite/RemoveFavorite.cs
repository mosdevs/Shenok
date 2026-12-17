using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Favorites;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Favorites.UseCases.RemoveFavorite;

public sealed class RemoveFavoriteValidator : AbstractValidator<RemoveFavoriteRequest>
{
    public RemoveFavoriteValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PageId).NotEmpty();
    }
}

public sealed class RemoveFavoriteUseCase(IFavoriteRepository favorites, IUnitOfWork unitOfWork)
    : IUseCase<RemoveFavoriteRequest, Unit>
{
    public async Task<Unit> ExecuteAsync(RemoveFavoriteRequest request, CancellationToken cancellationToken)
    {
        var favorite = await favorites.GetAsync(request.UserId, request.PageId, cancellationToken);
        if (favorite is not null)
        {
            favorite.Remove();
            await favorites.RemoveAsync(favorite, cancellationToken);
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        return Unit.Value;
    }
}