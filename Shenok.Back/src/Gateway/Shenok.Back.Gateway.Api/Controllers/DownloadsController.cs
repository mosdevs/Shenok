using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Gateway.Api.Http;
using Shenok.Back.Gateway.Application.Common;
using Shenok.Back.Gateway.Application.Downloads.UseCases.CompleteDownload;
using Shenok.Back.Gateway.Application.Downloads.UseCases.GetDownloads;
using Shenok.Back.Gateway.Application.Downloads.UseCases.RequestDownload;

namespace Shenok.Back.Gateway.Api.Controllers;

[ApiController]
[Route("downloads")]
public sealed class DownloadsController(
    GetDownloadsUseCase getDownloads,
    RequestDownloadUseCase requestDownload,
    CompleteDownloadUseCase completeDownload) : ControllerBase
{
    [HttpGet]
    public Task<IActionResult> Get(
        [FromQuery] string? status = null,
        [FromQuery] int limit = 20,
        [FromQuery] int offset = 0,
        CancellationToken cancellationToken = default) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new GetDownloadsRequest(GatewayCaller.RequireUserId(User), status, limit, offset),
            (request, token) => getDownloads.ExecuteAsync(request, token),
            cancellationToken);

    [HttpPost]
    public Task<IActionResult> Request(
        [FromBody] RequestDownloadBody body,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new RequestDownloadRequest(GatewayCaller.RequireUserId(User), body.VoiceId),
            (request, token) => requestDownload.ExecuteAsync(request, token),
            cancellationToken);

    [HttpPost("{voiceId:guid}/complete")]
    public Task<IActionResult> Complete(
        Guid voiceId,
        CancellationToken cancellationToken) =>
        GatewayHttp.OkAsync(
            HttpContext,
            new CompleteDownloadRequest(GatewayCaller.RequireUserId(User), voiceId),
            (request, token) => completeDownload.ExecuteAsync(request, token),
            cancellationToken);
}

public sealed record RequestDownloadBody(Guid VoiceId);