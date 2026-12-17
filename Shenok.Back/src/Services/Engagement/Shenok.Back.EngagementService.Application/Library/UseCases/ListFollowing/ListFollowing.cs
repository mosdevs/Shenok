using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.Library.UseCases.ListFollowing;

public sealed record FollowedPage(Guid PageId, DateTimeOffset FollowedAt);

public sealed class ListFollowingValidator : AbstractValidator<ListFollowingRequest>
{
    public ListFollowingValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Limit).GreaterThan(0).LessThanOrEqualTo(100);
        RuleFor(x => x.Offset).GreaterThanOrEqualTo(0);
    }
}

public sealed class ListFollowingUseCase(IUserPageRelationshipRepository relationships)
    : IUseCase<ListFollowingRequest, IReadOnlyList<FollowedPage>>
{
    public async Task<IReadOnlyList<FollowedPage>> ExecuteAsync(ListFollowingRequest request, CancellationToken cancellationToken)
    {
        var items = await relationships.GetFollowedByUserAsync(request.UserId, request.Limit, request.Offset, cancellationToken);
        return items.Select(r => new FollowedPage(r.PageId.Value, r.FollowedAt.HasValue ? new DateTimeOffset(r.FollowedAt.Value) : DateTimeOffset.MinValue)).ToList();
    }
}