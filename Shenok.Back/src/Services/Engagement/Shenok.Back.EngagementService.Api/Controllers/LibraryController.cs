using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Api.Shared.Security;
using Shenok.Back.EngagementService.Application.Library.UseCases.ListFollowing;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;

namespace Shenok.Back.EngagementService.Api.Controllers;

[ApiController]
[Route("library")]
[InternalService]
public sealed class LibraryController(
    ListFollowingUseCase listFollowing,
    ICallerContextAccessor caller) : ControllerBase
{
    [HttpGet("following")]
    public Task<IReadOnlyList<FollowedPage>> GetFollowing(
        [FromQuery] int limit = 20,
        [FromQuery] int offset = 0,
        CancellationToken cancellationToken = default) =>
        listFollowing.ExecuteAsync(
            new ListFollowingRequest(UserId.From(caller.GetRequired().UserId), limit, offset),
            cancellationToken);
}