using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;
using Shenok.Back.SharedKernel.DomainEvents;

namespace Shenok.Back.EngagementService.Domain.Aggregates.Playlists;

public sealed class Playlist : AggregateRoot<PlaylistId>
{
    public UserId UserId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public List<Guid> VoiceIds { get; private set; } = [];
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    private Playlist() { }

    public static Playlist Create(UserId userId, string name, IEnumerable<Guid>? voiceIds = null)
    {
        var playlist = new Playlist
        {
            Id = PlaylistId.New(),
            UserId = userId,
            Name = name,
            VoiceIds = voiceIds?.ToList() ?? [],
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        playlist.RaiseDomainEvent(new PlaylistCreatedDomainEvent(playlist.Id, userId, name));
        return playlist;
    }

    public void Rename(string name)
    {
        Name = name;
        UpdatedAt = DateTimeOffset.UtcNow;
        RaiseDomainEvent(new PlaylistRenamedDomainEvent(Id, UserId, name));
    }

    public void ReplaceVoices(IEnumerable<Guid> voiceIds)
    {
        VoiceIds = voiceIds.ToList();
        UpdatedAt = DateTimeOffset.UtcNow;
        RaiseDomainEvent(new PlaylistVoicesReplacedDomainEvent(Id, UserId, VoiceIds));
    }

    public void AddVoice(Guid voiceId)
    {
        if (!VoiceIds.Contains(voiceId))
        {
            VoiceIds.Add(voiceId);
            UpdatedAt = DateTimeOffset.UtcNow;
        }
    }

    public void RemoveVoice(Guid voiceId)
    {
        VoiceIds.Remove(voiceId);
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}

public sealed record PlaylistId
{
    public Guid Value { get; }

    private PlaylistId(Guid value) => Value = value;

    public static PlaylistId New() => new(Guid.NewGuid());
    public static PlaylistId From(Guid value) => new(value);

    public override string ToString() => Value.ToString();
}

public sealed class PlaylistCreatedDomainEvent : DomainEvent
{
    public PlaylistId PlaylistId { get; }
    public UserId UserId { get; }
    public string Name { get; }

    public PlaylistCreatedDomainEvent(PlaylistId playlistId, UserId userId, string name)
    {
        PlaylistId = playlistId;
        UserId = userId;
        Name = name;
    }
}

public sealed class PlaylistRenamedDomainEvent : DomainEvent
{
    public PlaylistId PlaylistId { get; }
    public UserId UserId { get; }
    public string Name { get; }

    public PlaylistRenamedDomainEvent(PlaylistId playlistId, UserId userId, string name)
    {
        PlaylistId = playlistId;
        UserId = userId;
        Name = name;
    }
}

public sealed class PlaylistVoicesReplacedDomainEvent : DomainEvent
{
    public PlaylistId PlaylistId { get; }
    public UserId UserId { get; }
    public IReadOnlyList<Guid> VoiceIds { get; }

    public PlaylistVoicesReplacedDomainEvent(PlaylistId playlistId, UserId userId, IReadOnlyList<Guid> voiceIds)
    {
        PlaylistId = playlistId;
        UserId = userId;
        VoiceIds = voiceIds;
    }
}