using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;
using Shenok.Back.Gateway.Application.Common;
using Shenok.Back.Gateway.Application.Common.Interfaces;
using Shenok.Back.Gateway.Application.Playback.UseCases.OpenPlaylist;
using Shenok.Back.Gateway.Application.Playback.UseCases.OpenSegment;

namespace Shenok.Back.Gateway.Api.Controllers;

/// <summary>
/// Public media endpoints for HLS playlist and segment streaming.
/// These endpoints are anonymous — the signed URL is the credential.
/// </summary>
[ApiController]
[Route("audio")]
[AllowAnonymous]
public sealed class MediaController(
    OpenPlaylistUseCase openPlaylist,
    OpenSegmentUseCase openSegment) : ControllerBase
{
    /// <summary>
    /// Returns an HLS playlist (m3u8) for a voice.
    /// Scan form: <c>/audio/{voiceId}/playlist.m3u8?waveformId={waveformId}&amp;exp={unix}&amp;sig={hmac}</c>
    /// Page-list form: <c>/audio/{voiceId}/playlist.m3u8?exp={unix}&amp;sig={hmac}</c>
    /// </summary>
    [HttpGet("{voiceId:guid}/playlist.m3u8")]
    public async Task<IActionResult> Playlist(
        Guid voiceId,
        [FromQuery(Name = "waveformId")] Guid? waveformId,
        [FromQuery(Name = "exp")] long expiresUnixSeconds,
        [FromQuery(Name = "sig")] string signature,
        CancellationToken cancellationToken)
    {
        var request = new OpenPlaylistRequest(voiceId, waveformId, expiresUnixSeconds, signature);
        var response = await openPlaylist.ExecuteAsync(request, cancellationToken);
        Response.Headers[HeaderNames.CacheControl] = "no-store";
        return Content(response.Playlist, "application/vnd.apple.mpegurl");
    }

    /// <summary>
    /// Streams one HLS media segment.
    /// <c>/audio/{voiceId}/segments/{relativePath}?exp={unix}&amp;sig={hmac}</c>
    /// </summary>
    [HttpGet("{voiceId:guid}/segments/{**relativePath}")]
    public async Task<IActionResult> Segment(
        Guid voiceId,
        string relativePath,
        [FromQuery(Name = "exp")] long expiresUnixSeconds,
        [FromQuery(Name = "sig")] string signature,
        CancellationToken cancellationToken)
    {
        var request = new OpenSegmentRequest(voiceId, relativePath, expiresUnixSeconds, signature);
        var opened = await openSegment.ExecuteAsync(request, cancellationToken);
        Response.Headers[HeaderNames.CacheControl] = "no-store";
        return new FileStreamResult(opened.Content, opened.ContentType)
        {
            EnableRangeProcessing = true,
            FileDownloadName = Path.GetFileName(relativePath)
        };
    }
}