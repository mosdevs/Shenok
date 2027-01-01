using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Application.VoiceLikes;

/// <summary>Selected episode IDs whose like state the caller needs.</summary>
public sealed record ListVoiceLikesRequest(Guid UserId, IReadOnlyList<Guid> VoiceIds);
/// <summary>One episode liked by the current caller.</summary>
public sealed record VoiceLikeItem(Guid VoiceId, DateTimeOffset CreatedAt);
/// <summary>An idempotent like/unlike command for one caller and episode.</summary>
public sealed record SetVoiceLikeRequest(Guid UserId, Guid VoiceId, bool Liked);

public sealed class ListVoiceLikesValidator : AbstractValidator<ListVoiceLikesRequest>
{
    public ListVoiceLikesValidator()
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
public sealed class ListVoiceLikesUseCase(IVoiceLikeRepository likes) : IUseCase<ListVoiceLikesRequest, IReadOnlyList<VoiceLikeItem>>
{
    public async Task<IReadOnlyList<VoiceLikeItem>> ExecuteAsync(ListVoiceLikesRequest request, CancellationToken cancellationToken) =>
        (await likes.ListAsync(request.UserId, request.VoiceIds, cancellationToken))
            .Select(like => new VoiceLikeItem(like.VoiceId, like.CreatedAt)).ToArray();
}
public sealed class SetVoiceLikeUseCase(IVoiceLikeRepository likes) : IUseCase<SetVoiceLikeRequest>
{
    public Task ExecuteAsync(SetVoiceLikeRequest request, CancellationToken cancellationToken) =>
        likes.SetAsync(request.UserId, request.VoiceId, request.Liked, cancellationToken);
}
