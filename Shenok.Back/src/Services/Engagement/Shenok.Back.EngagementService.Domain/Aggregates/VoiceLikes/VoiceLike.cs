namespace Shenok.Back.EngagementService.Domain.Aggregates.VoiceLikes;

/// <summary>A caller's independent like for one episode.</summary>
public sealed class VoiceLike
{
    public Guid UserId { get; private set; }
    public Guid VoiceId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    private VoiceLike() { }

    public static VoiceLike Create(Guid userId, Guid voiceId, DateTimeOffset createdAt)
    {
        if (userId == Guid.Empty) throw new ArgumentException("A user is required.", nameof(userId));
        if (voiceId == Guid.Empty) throw new ArgumentException("A voice is required.", nameof(voiceId));
        return new VoiceLike { UserId = userId, VoiceId = voiceId, CreatedAt = createdAt };
    }
}
