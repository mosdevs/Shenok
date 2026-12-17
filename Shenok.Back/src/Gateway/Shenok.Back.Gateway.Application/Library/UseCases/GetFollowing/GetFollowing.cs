using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Library.UseCases.GetFollowing;

public sealed record GetFollowingRequest(Guid UserId, int Limit = 20, int Offset = 0);

public sealed record GetFollowingResponse(IReadOnlyList<FollowedPage> Items);

public sealed class GetFollowingValidator : AbstractValidator<GetFollowingRequest>
{
    public GetFollowingValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Limit).InclusiveBetween(1, 100);
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
    }
}

public sealed class GetFollowingUseCase(IEngagementGateway engagement) : IUseCase<GetFollowingRequest, GetFollowingResponse>
{
    public async Task<GetFollowingResponse> ExecuteAsync(GetFollowingRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var items = await engagement.GetFollowingAsync(request.UserId, request.Limit, request.Offset, cancellationToken);
        return new GetFollowingResponse(items);
    }
}