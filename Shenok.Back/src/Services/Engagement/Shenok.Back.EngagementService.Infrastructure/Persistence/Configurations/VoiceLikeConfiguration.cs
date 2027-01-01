using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Shenok.Back.EngagementService.Domain.Aggregates.VoiceLikes;

namespace Shenok.Back.EngagementService.Infrastructure.Persistence.Configurations;

internal sealed class VoiceLikeConfiguration : IEntityTypeConfiguration<VoiceLike>
{
    public void Configure(EntityTypeBuilder<VoiceLike> builder)
    {
        builder.ToTable("voice_likes");
        builder.HasKey(like => new { like.UserId, like.VoiceId }).HasName("pk_voice_likes");
        builder.Property(like => like.UserId).ValueGeneratedNever();
        builder.Property(like => like.VoiceId).ValueGeneratedNever();
        builder.Property(like => like.CreatedAt).IsRequired();
    }
}
