using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Gateway.Api.Http;
using Shenok.Back.Gateway.Application.VoiceLikes;

namespace Shenok.Back.Gateway.Api.Controllers;

[ApiController]
public sealed class VoiceLikesController(GetVoiceLikesUseCase getLikes, SetVoiceLikeUseCase setLike) : ControllerBase
{
    /// <summary>Gets the authenticated caller's likes for up to 100 episode IDs.</summary>
    [HttpGet("/voice-likes")]
    public Task<IActionResult> Get([FromQuery] string? voiceIds, CancellationToken cancellationToken)
    {
        var tokens = (voiceIds ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (tokens.Length > 100 || tokens.Any(token => !Guid.TryParse(token, out var id) || id == Guid.Empty))
            return Task.FromResult(GatewayHttp.FieldProblem(HttpContext, "voiceIds",
                "حداکثر ۱۰۰ شناسهٔ معتبر قسمت ارسال کنید."));

        return GatewayHttp.OkAsync(HttpContext,
            new GetVoiceLikesRequest(GatewayCaller.RequireUserId(User), tokens.Select(Guid.Parse).Distinct().ToArray()),
            (request, ct) => getLikes.ExecuteAsync(request, ct), cancellationToken);
    }

    /// <summary>Likes an accessible episode for the authenticated caller.</summary>
    [HttpPost("/voices/{voiceId:guid}/like")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> Like(Guid voiceId, CancellationToken cancellationToken) => Set(voiceId, true, cancellationToken);

    /// <summary>Removes the authenticated caller's episode like.</summary>
    [HttpDelete("/voices/{voiceId:guid}/like")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> Unlike(Guid voiceId, CancellationToken cancellationToken) => Set(voiceId, false, cancellationToken);

    private Task<IActionResult> Set(Guid voiceId, bool liked, CancellationToken cancellationToken) =>
        GatewayHttp.NoContentAsync(HttpContext,
            new SetVoiceLikeRequest(GatewayCaller.RequireUserId(User), voiceId, liked, GatewayCaller.IsAdmin(User)),
            (request, ct) => setLike.ExecuteAsync(request, ct), cancellationToken);
}
