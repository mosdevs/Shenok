using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Profile.UseCases.GetUserBadges;

public sealed record GetUserBadgesRequest(Guid UserId);

public sealed class GetUserBadgesValidator : AbstractValidator<GetUserBadgesRequest>
{
    public GetUserBadgesValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
    }
}

public sealed class GetUserBadgesUseCase(IEngagementGateway engagement)
    : IUseCase<GetUserBadgesRequest, IReadOnlyList<UserBadge>>
{
    public async Task<IReadOnlyList<UserBadge>> ExecuteAsync(
        GetUserBadgesRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return await engagement.GetBadgesAsync(request.UserId, cancellationToken);
    }
}
