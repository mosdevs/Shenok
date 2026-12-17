using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Favorites.UseCases.AddFavorite;

public sealed record AddFavoriteRequest(Guid UserId, Guid PageId);

public sealed class AddFavoriteValidator : AbstractValidator<AddFavoriteRequest>
{
    public AddFavoriteValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.PageId).NotEmpty();
    }
}

public sealed class AddFavoriteUseCase(IEngagementGateway engagement) : IUseCase<AddFavoriteRequest>
{
    public async Task ExecuteAsync(AddFavoriteRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await engagement.AddFavoriteAsync(request.UserId, request.PageId, cancellationToken);
    }
}