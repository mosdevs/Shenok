using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Favorites.UseCases.RemoveFavorite;

public sealed record RemoveFavoriteRequest(Guid UserId, Guid PageId);

public sealed class RemoveFavoriteValidator : AbstractValidator<RemoveFavoriteRequest>
{
    public RemoveFavoriteValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PageId).NotEmpty();
    }
}

public sealed class RemoveFavoriteUseCase(IEngagementGateway engagement) : IUseCase<RemoveFavoriteRequest>
{
    public async Task ExecuteAsync(RemoveFavoriteRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await engagement.RemoveFavoriteAsync(request.UserId, request.PageId, cancellationToken);
    }
}