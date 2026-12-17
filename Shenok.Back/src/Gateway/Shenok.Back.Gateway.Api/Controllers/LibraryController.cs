using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Gateway.Api.Http;
using Shenok.Back.Gateway.Application.Common;
using Shenok.Back.Gateway.Application.Library.UseCases.GetFollowing;

namespace Shenok.Back.Gateway.Api.Controllers;

[ApiController]
[Route("library")]
public sealed class LibraryController(GetFollowingUseCase getFollowing) : ControllerBase
{
    [HttpGet("following")]
    public Task<IActionResult> GetFollowing(
        [FromQuery] int limit = 20,
        [FromQuery] int offset = 0,
        CancellationToken cancellationToken = default) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetFollowingRequest(GatewayCaller.RequireUserId(User), limit, offset),
            (request, token) => getFollowing.ExecuteAsync(request, token),
            cancellationToken);
}