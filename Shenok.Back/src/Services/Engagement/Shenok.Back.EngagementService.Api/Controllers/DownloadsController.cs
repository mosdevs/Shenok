using Microsoft.AspNetCore.Mvc;
using Shenok.Back.Api.Shared.Security;
using Shenok.Back.EngagementService.Api.Http;
using Shenok.Back.EngagementService.Application.Downloads.UseCases.CompleteDownload;
using Shenok.Back.EngagementService.Application.Downloads.UseCases.ListDownloads;
using Shenok.Back.EngagementService.Application.Downloads.UseCases.RequestDownload;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;

// Fully qualified names to avoid ambiguity
using ListDownloadsItem = Shenok.Back.EngagementService.Application.Downloads.UseCases.ListDownloads.DownloadItem;
using RequestDownloadItem = Shenok.Back.EngagementService.Application.Downloads.UseCases.RequestDownload.DownloadItem;
using CompleteDownloadItem = Shenok.Back.EngagementService.Application.Downloads.UseCases.CompleteDownload.DownloadItem;

namespace Shenok.Back.EngagementService.Api.Controllers;

[ApiController]
[Route("downloads")]
[InternalService]
public sealed class DownloadsController(
    RequestDownloadUseCase requestDownload,
    ListDownloadsUseCase listDownloads,
    CompleteDownloadUseCase completeDownload,
    ICallerContextAccessor caller) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<ListDownloadsItem>> Get(
        [FromQuery] string? status = null,
        [FromQuery] int limit = 20,
        [FromQuery] int offset = 0,
        CancellationToken cancellationToken = default) =>
        listDownloads.ExecuteAsync(
            new ListDownloadsRequest(UserId.From(caller.GetRequired().UserId), status, limit, offset),
            cancellationToken);

    [HttpPost]
    public Task<RequestDownloadItem> Request(
        [FromBody] RequestDownloadBody body,
        CancellationToken cancellationToken) =>
        requestDownload.ExecuteAsync(
            new RequestDownloadRequest(UserId.From(caller.GetRequired().UserId), body.VoiceId),
            cancellationToken);

    [HttpPost("{voiceId:guid}/complete")]
    public Task<CompleteDownloadItem> Complete(
        Guid voiceId,
        CancellationToken cancellationToken) =>
        completeDownload.ExecuteAsync(
            new CompleteDownloadRequest(UserId.From(caller.GetRequired().UserId), voiceId),
            cancellationToken);
}

public sealed record RequestDownloadBody(Guid VoiceId);