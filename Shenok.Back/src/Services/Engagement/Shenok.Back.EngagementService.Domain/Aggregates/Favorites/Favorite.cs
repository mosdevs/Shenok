using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;
using Shenok.Back.SharedKernel.DomainEvents;

namespace Shenok.Back.EngagementService.Domain.Aggregates.Favorites;

public sealed class Favorite : AggregateRoot<FavoriteId>
{
    public UserId UserId { get; private set; }
    public PageId PageId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    private Favorite() { }

    public static Favorite Create(UserId userId, PageId pageId)
    {
        var favorite = new Favorite
        {
            Id = FavoriteId.New(),
            UserId = userId,
            PageId = pageId,
            CreatedAt = DateTimeOffset.UtcNow
        };
        favorite.RaiseDomainEvent(new FavoriteAddedDomainEvent(favorite.Id, userId, pageId));
        return favorite;
    }

    public void Remove() => RaiseDomainEvent(new FavoriteRemovedDomainEvent(Id, UserId, PageId));
}

public sealed record FavoriteId
{
    public Guid Value { get; }

    private FavoriteId(Guid value) => Value = value;

    public static FavoriteId New() => new(Guid.NewGuid());
    public static FavoriteId From(Guid value) => new(value);

    public override string ToString() => Value.ToString();
}

public sealed class FavoriteAddedDomainEvent : DomainEvent
{
    public FavoriteId FavoriteId { get; }
    public UserId UserId { get; }
    public PageId PageId { get; }

    public FavoriteAddedDomainEvent(FavoriteId favoriteId, UserId userId, PageId pageId)
    {
        FavoriteId = favoriteId;
        UserId = userId;
        PageId = pageId;
    }
}

public sealed class FavoriteRemovedDomainEvent : DomainEvent
{
    public FavoriteId FavoriteId { get; }
    public UserId UserId { get; }
    public PageId PageId { get; }

    public FavoriteRemovedDomainEvent(FavoriteId favoriteId, UserId userId, PageId pageId)
    {
        FavoriteId = favoriteId;
        UserId = userId;
        PageId = pageId;
    }
}