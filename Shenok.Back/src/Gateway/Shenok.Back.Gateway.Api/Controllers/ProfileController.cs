using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Gateway.Api.Http;
using Shenok.Back.Gateway.Application.Profile.UseCases.GetUserBadges;
using Shenok.Back.Gateway.Application.Profile.UseCases.GetUserListeningStats;
using Shenok.Back.Gateway.Application.Profile.UseCases.GetWeeklyListeningGoal;

namespace Shenok.Back.Gateway.Api.Controllers;

[ApiController]
[Route("users/me")]
public sealed class ProfileController(
    GetUserListeningStatsUseCase listeningStats,
    GetUserBadgesUseCase badges,
    GetWeeklyListeningGoalUseCase weeklyGoal) : ControllerBase
{
    [HttpGet("stats")]
    public Task<IActionResult> Stats(CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetUserListeningStatsRequest(GatewayCaller.RequireUserId(User)),
            (request, token) => listeningStats.ExecuteAsync(request, token),
            cancellationToken);

    [HttpGet("badges")]
    public Task<IActionResult> UserBadges(CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetUserBadgesRequest(GatewayCaller.RequireUserId(User)),
            (request, token) => badges.ExecuteAsync(request, token),
            cancellationToken);

    [HttpGet("weekly-goal")]
    public Task<IActionResult> WeeklyGoal(CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetWeeklyListeningGoalRequest(GatewayCaller.RequireUserId(User)),
            (request, token) => weeklyGoal.ExecuteAsync(request, token),
            cancellationToken);
}
