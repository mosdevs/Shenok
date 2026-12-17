using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Shenok.Back.EngagementService.Domain.Aggregates.Favorites;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Configurations;

internal sealed class FavoriteConfiguration : IEntityTypeConfiguration<Favorite>
{
    public const string TableName = "favorites";
    public const string PrimaryKeyName = "pk_favorites";

    public void Configure(EntityTypeBuilder<Favorite> builder)
    {
        builder.ToTable(TableName);
        builder.HasKey(f => f.Id).HasName(PrimaryKeyName);

        builder.Property(f => f.Id)
            .HasConversion(id => id.Value, value => FavoriteId.From(value))
            .ValueGeneratedNever();

        builder.Property(f => f.UserId)
            .HasConversion(id => id.Value, value => UserId.From(value))
            .IsRequired();

        builder.Property(f => f.PageId)
            .HasConversion(id => id.Value, value => PageId.From(value))
            .IsRequired();

        builder.Property(f => f.CreatedAt)
            .IsRequired();

        builder.HasIndex(f => new { f.UserId, f.PageId })
            .IsUnique()
            .HasDatabaseName("ix_favorites_user_page");

        builder.HasIndex(f => f.UserId)
            .HasDatabaseName("ix_favorites_user");
    }
}