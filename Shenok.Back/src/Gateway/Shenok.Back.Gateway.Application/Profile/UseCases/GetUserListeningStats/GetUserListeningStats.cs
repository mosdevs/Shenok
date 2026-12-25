using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Profile.UseCases.GetUserListeningStats;

public sealed record GetUserListeningStatsRequest(Guid UserId);

public sealed class GetUserListeningStatsValidator : AbstractValidator<GetUserListeningStatsRequest>
{
    public GetUserListeningStatsValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
    }
}

public sealed class GetUserListeningStatsUseCase(IEngagementGateway engagement)
    : IUseCase<GetUserListeningStatsRequest, UserListeningStats>
{
    public async Task<UserListeningStats> ExecuteAsync(
        GetUserListeningStatsRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return await engagement.GetListeningStatsAsync(request.UserId, cancellationToken);
    }
}
