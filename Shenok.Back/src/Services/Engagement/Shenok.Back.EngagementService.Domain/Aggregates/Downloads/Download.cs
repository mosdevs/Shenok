using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;
using Shenok.Back.SharedKernel.DomainEvents;

namespace Shenok.Back.EngagementService.Domain.Aggregates.Downloads;

public sealed class Download : AggregateRoot<DownloadId>
{
    public UserId UserId { get; private set; }
    public Guid VoiceId { get; private set; }
    public string Status { get; private set; } = "Pending";
    public DateTimeOffset RequestedAt { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }

    private Download() { }

    public static Download Create(UserId userId, Guid voiceId)
    {
        var download = new Download
        {
            Id = DownloadId.New(),
            UserId = userId,
            VoiceId = voiceId,
            Status = "Pending",
            RequestedAt = DateTimeOffset.UtcNow
        };
        download.RaiseDomainEvent(new DownloadRequestedDomainEvent(download.Id, userId, voiceId));
        return download;
    }

    public void Complete()
    {
        if (Status == "Pending")
        {
            Status = "Completed";
            CompletedAt = DateTimeOffset.UtcNow;
            RaiseDomainEvent(new DownloadCompletedDomainEvent(Id, UserId, VoiceId));
        }
    }
}

public sealed record DownloadId
{
    public Guid Value { get; }

    private DownloadId(Guid value) => Value = value;

    public static DownloadId New() => new(Guid.NewGuid());
    public static DownloadId From(Guid value) => new(value);

    public override string ToString() => Value.ToString();
}

public sealed class DownloadRequestedDomainEvent : DomainEvent
{
    public DownloadId DownloadId { get; }
    public UserId UserId { get; }
    public Guid VoiceId { get; }

    public DownloadRequestedDomainEvent(DownloadId downloadId, UserId userId, Guid voiceId)
    {
        DownloadId = downloadId;
        UserId = userId;
        VoiceId = voiceId;
    }
}

public sealed class DownloadCompletedDomainEvent : DomainEvent
{
    public DownloadId DownloadId { get; }
    public UserId UserId { get; }
    public Guid VoiceId { get; }

    public DownloadCompletedDomainEvent(DownloadId downloadId, UserId userId, Guid voiceId)
    {
        DownloadId = downloadId;
        UserId = userId;
        VoiceId = voiceId;
    }
}