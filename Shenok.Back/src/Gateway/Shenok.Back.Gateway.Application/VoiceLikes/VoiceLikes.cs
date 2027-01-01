using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Application.Abstractions.Exceptions;
using Shenok.Back.Gateway.Application.Common;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.VoiceLikes;

/// <summary>Episode IDs to check for the authenticated caller.</summary>
public sealed record GetVoiceLikesRequest(Guid UserId, IReadOnlyList<Guid> VoiceIds);
/// <summary>The caller's likes among the requested episodes.</summary>
public sealed record GetVoiceLikesResponse(IReadOnlyList<VoiceLikeItem> Items);
/// <summary>An idempotent change to the authenticated caller's episode like.</summary>
public sealed record SetVoiceLikeRequest(Guid UserId, Guid VoiceId, bool Liked, bool IsAdmin);

public sealed class GetVoiceLikesValidator : AbstractValidator<GetVoiceLikesRequest>
{
    public GetVoiceLikesValidator()
    {
        RuleFor(request => request.UserId).NotEmpty();
        RuleFor(request => request.VoiceIds).NotNull().Must(ids => ids is null || ids.Count <= 100);
        RuleForEach(request => request.VoiceIds).NotEmpty();
    }
}

public sealed class SetVoiceLikeValidator : AbstractValidator<SetVoiceLikeRequest>
{
    public SetVoiceLikeValidator()
    {
        RuleFor(request => request.UserId).NotEmpty();
        RuleFor(request => request.VoiceId).NotEmpty();
    }
}

public sealed class GetVoiceLikesUseCase(IEngagementGateway engagement)
    : IUseCase<GetVoiceLikesRequest, GetVoiceLikesResponse>
{
    public async Task<GetVoiceLikesResponse> ExecuteAsync(GetVoiceLikesRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var items = await engagement.GetVoiceLikesAsync(request.UserId, request.VoiceIds, cancellationToken);
        return new GetVoiceLikesResponse(items);
    }
}

public sealed class SetVoiceLikeUseCase(IContentGateway content, IEngagementGateway engagement)
    : IUseCase<SetVoiceLikeRequest>
{
    public async Task ExecuteAsync(SetVoiceLikeRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (request.Liked)
        {
            var voice = await content.GetVoiceAsync(request.VoiceId, cancellationToken);
            var page = await content.GetPageAsync(voice.PageId, cancellationToken);
            if (!page.Voices.Any(item => item.VoiceId == voice.VoiceId))
                throw new NotFoundException("قسمت پیدا نشد.");

            if (request.UserId != page.OwnerId && !request.IsAdmin)
            {
                if (!string.Equals(page.Status, "Published", StringComparison.OrdinalIgnoreCase))
                    throw new NotFoundException("قسمت پیدا نشد.");
                if (!await engagement.CanPlayAsync(page.PageId, cancellationToken))
                    throw new ForbiddenException(GatewayLimits.LockedDetail);
            }
        }

        // An account can still remove its own like after an episode is removed.
        await engagement.SetVoiceLikeAsync(request.UserId, request.VoiceId, request.Liked, cancellationToken);
    }
}
