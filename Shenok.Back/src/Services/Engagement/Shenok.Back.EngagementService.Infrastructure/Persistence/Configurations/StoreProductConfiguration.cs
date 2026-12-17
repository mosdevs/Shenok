using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Shenok.Back.EngagementService.Domain.Aggregates.Store;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Configurations;

internal sealed class StoreProductConfiguration : IEntityTypeConfiguration<StoreProduct>
{
    public const string TableName = "store_products";
    public const string PrimaryKeyName = "pk_store_products";

    public void Configure(EntityTypeBuilder<StoreProduct> builder)
    {
        builder.ToTable(TableName);
        builder.HasKey(p => p.Id).HasName(PrimaryKeyName);

        builder.Property(p => p.Id)
            .HasConversion(id => id.Value, value => StoreProductId.From(value))
            .ValueGeneratedNever();

        builder.Property(p => p.PageId)
            .IsRequired();

        builder.Property(p => p.Title)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(p => p.Available)
            .IsRequired();

        builder.HasIndex(p => p.PageId)
            .IsUnique()
            .HasDatabaseName("ix_store_products_page");
    }
}