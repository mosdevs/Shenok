using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Api.Shared.Security;
using Shenok.Back.EngagementService.Api.Http;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserBadges;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserListeningStats;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetWeeklyListeningGoal;

namespace Shenok.Back.EngagementService.Api.Controllers;

[ApiController]
[InternalService]
public sealed class InternalProfileController(
    GetUserListeningStatsUseCase listeningStats,
    GetUserBadgesUseCase badges,
    GetWeeklyListeningGoalUseCase weeklyGoal) : ControllerBase
{
    [HttpGet("/internal/users/{userId:guid}/listening-stats")]
    public Task<IActionResult> ListeningStats(
        Guid userId,
        CancellationToken cancellationToken) =>
        UseCaseHttp.OkAsync(
            HttpContext,
            new GetUserListeningStatsRequest(userId),
            (request, token) => listeningStats.ExecuteAsync(request, token),
            cancellationToken);

    [HttpGet("/internal/users/{userId:guid}/badges")]
    public Task<IActionResult> UserBadges(
        Guid userId,
        CancellationToken cancellationToken) =>
        UseCaseHttp.OkAsync(
            HttpContext,
            new GetUserBadgesRequest(userId),
            async (request, token) => (await badges.ExecuteAsync(request, token)).Badges,
            cancellationToken);

    [HttpGet("/internal/users/{userId:guid}/weekly-goal")]
    public Task<IActionResult> WeeklyGoal(
        Guid userId,
        CancellationToken cancellationToken) =>
        UseCaseHttp.OkAsync(
            HttpContext,
            new GetWeeklyListeningGoalRequest(userId),
            (request, token) => weeklyGoal.ExecuteAsync(request, token),
            cancellationToken);
}
