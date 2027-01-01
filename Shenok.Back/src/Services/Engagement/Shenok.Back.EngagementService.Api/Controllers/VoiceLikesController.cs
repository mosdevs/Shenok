using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Api.Shared.Errors;
using Shenok.Back.Api.Shared.Security;
using Shenok.Back.EngagementService.Api.Http;
using Shenok.Back.EngagementService.Application.VoiceLikes;
using Shenok.Back.SharedKernel;

namespace Shenok.Back.EngagementService.Api.Controllers;

[ApiController]
[InternalService]
public sealed class VoiceLikesController(ListVoiceLikesUseCase list, SetVoiceLikeUseCase set, ICallerContextAccessor caller) : ControllerBase
{
    [HttpGet("/voice-likes")]
    public async Task<IActionResult> Get([FromQuery] string? voiceIds, CancellationToken cancellationToken)
    {
        var tokens = (voiceIds ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (tokens.Length > 100 || tokens.Any(token => !Guid.TryParse(token, out var id) || id == Guid.Empty))
            return ApiProblems.Result(ApiProblems.Validation(HttpContext.TraceIdentifier,
                new Dictionary<string, string[]> { ["voiceIds"] = ["حداکثر ۱۰۰ شناسهٔ معتبر قسمت ارسال کنید."] }));
        return await UseCaseHttp.OkAsync(HttpContext,
            new ListVoiceLikesRequest(caller.GetRequired().UserId, tokens.Select(Guid.Parse).Distinct().ToArray()),
            (request, ct) => list.ExecuteAsync(request, ct), cancellationToken);
    }

    [HttpPost("/voices/{voiceId:guid}/like")]
    public Task<IActionResult> Like(Guid voiceId, CancellationToken cancellationToken) => Set(voiceId, true, cancellationToken);

    [HttpDelete("/voices/{voiceId:guid}/like")]
    public Task<IActionResult> Unlike(Guid voiceId, CancellationToken cancellationToken) => Set(voiceId, false, cancellationToken);

    private async Task<IActionResult> Set(Guid voiceId, bool liked, CancellationToken cancellationToken)
    {
        var request = new SetVoiceLikeRequest(caller.GetRequired().UserId, voiceId, liked);
        var invalid = await UseCaseHttp.ProblemAsync(HttpContext, request, cancellationToken);
        if (invalid is not null) return invalid;
        await set.ExecuteAsync(request, cancellationToken);
        return NoContent();
    }
}
