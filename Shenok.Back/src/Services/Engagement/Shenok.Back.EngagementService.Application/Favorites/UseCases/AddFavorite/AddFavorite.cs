using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Application.Abstractions.Exceptions;
using Shenok.Back.EngagementService.Application.Common;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.Favorites;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;
using Shenok.Back.SharedKernel;

namespace Shenok.Back.EngagementService.Application.Favorites.UseCases.AddFavorite;

public sealed class AddFavoriteValidator : AbstractValidator<AddFavoriteRequest>
{
    public AddFavoriteValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PageId).NotEmpty();
    }
}

public sealed class AddFavoriteUseCase(
    IFavoriteRepository favorites,
    IUserPageRelationshipRepository relationships,
    IUnitOfWork unitOfWork) : IUseCase<AddFavoriteRequest, Unit>
{
    public async Task<Unit> ExecuteAsync(AddFavoriteRequest request, CancellationToken cancellationToken)
    {
        if (await favorites.ExistsAsync(request.UserId, request.PageId, cancellationToken))
            return Unit.Value;

        var relationship = await relationships.GetAsync(request.UserId, request.PageId, cancellationToken);
        if (relationship is null)
            throw new UnavailableException("Page not found or not published.");

        var favorite = Favorite.Create(request.UserId, request.PageId);
        await favorites.AddAsync(favorite, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Unit.Value;
    }
}