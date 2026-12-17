using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Shenok.Back.EngagementService.Domain.Aggregates.Downloads;
using Shenok.Back.EngagementService.Domain.Aggregates.UserPageRelationships;
using Shenok.Back.SharedKernel;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Configurations;

internal sealed class DownloadConfiguration : IEntityTypeConfiguration<Download>
{
    public const string TableName = "downloads";
    public const string PrimaryKeyName = "pk_downloads";

    public void Configure(EntityTypeBuilder<Download> builder)
    {
        builder.ToTable(TableName);
        builder.HasKey(d => d.Id).HasName(PrimaryKeyName);

        builder.Property(d => d.Id)
            .HasConversion(id => id.Value, value => DownloadId.From(value))
            .ValueGeneratedNever();

        builder.Property(d => d.UserId)
            .HasConversion(id => id.Value, value => UserId.From(value))
            .IsRequired();

        builder.Property(d => d.VoiceId)
            .IsRequired();

        builder.Property(d => d.Status)
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(d => d.RequestedAt)
            .IsRequired();

        builder.Property(d => d.CompletedAt)
            .IsRequired(false);

        builder.HasIndex(d => new { d.UserId, d.VoiceId })
            .IsUnique()
            .HasDatabaseName("ix_downloads_user_voice");

        builder.HasIndex(d => d.UserId)
            .HasDatabaseName("ix_downloads_user");
    }
}