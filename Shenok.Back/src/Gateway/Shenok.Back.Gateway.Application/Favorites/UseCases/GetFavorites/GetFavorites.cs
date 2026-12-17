using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Favorites.UseCases.GetFavorites;

public sealed record GetFavoritesRequest(Guid UserId, int Limit = 20, int Offset = 0);

public sealed record GetFavoritesResponse(IReadOnlyList<FavoriteItem> Items);

public sealed class GetFavoritesValidator : AbstractValidator<GetFavoritesRequest>
{
    public GetFavoritesValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Limit).InclusiveBetween(1, 100);
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
    }
}

public sealed class GetFavoritesUseCase(IEngagementGateway engagement) : IUseCase<GetFavoritesRequest, GetFavoritesResponse>
{
    public async Task<GetFavoritesResponse> ExecuteAsync(GetFavoritesRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var items = await engagement.GetFavoritesAsync(request.UserId, request.Limit, request.Offset, cancellationToken);
        return new GetFavoritesResponse(items);
    }
}