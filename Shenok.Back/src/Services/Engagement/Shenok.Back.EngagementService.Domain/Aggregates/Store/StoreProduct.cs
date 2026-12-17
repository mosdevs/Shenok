using Shenok.Back.SharedKernel;

namespace Shenok.Back.EngagementService.Domain.Aggregates.Store;

public sealed class StoreProduct : AggregateRoot<StoreProductId>
{
    public Guid PageId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public bool Available { get; private set; }

    private StoreProduct() { }

    public static StoreProduct Create(Guid pageId, string title, bool available = false)
    {
        var product = new StoreProduct
        {
            Id = StoreProductId.New(),
            PageId = pageId,
            Title = title,
            Available = available
        };
        return product;
    }

    public void SetAvailability(bool available) => Available = available;
}

public sealed record StoreProductId
{
    public Guid Value { get; }

    private StoreProductId(Guid value) => Value = value;

    public static StoreProductId New() => new(Guid.NewGuid());
    public static StoreProductId From(Guid value) => new(value);

    public override string ToString() => Value.ToString();
}