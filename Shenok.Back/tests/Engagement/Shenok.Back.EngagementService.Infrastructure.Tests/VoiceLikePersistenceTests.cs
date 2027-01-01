using Microsoft.Extensions.DependencyInjection;
using Shenok.Back.EngagementService.Domain.Repositories;

namespace Shenok.Back.EngagementService.Infrastructure.Tests;

[Collection(InfrastructureFixture.Name)]
public sealed class VoiceLikePersistenceTests(InfrastructureFixture fixture)
{
    [Fact]
    public async Task Concurrent_retries_create_one_like_and_unlike_cannot_remove_another_users_like()
    {
        var user = Guid.NewGuid();
        var other = Guid.NewGuid();
        var voice = Guid.NewGuid();
        await Task.WhenAll(Enumerable.Range(0, 8).Select(async _ =>
        {
            await using var scope = fixture.CreateScope();
            await scope.ServiceProvider.GetRequiredService<IVoiceLikeRepository>().SetAsync(user, voice, true, default);
        }));
        await using (var scope = fixture.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IVoiceLikeRepository>();
            var liked = Assert.Single(await repository.ListAsync(user, [voice], default));
            Assert.Equal(user, liked.UserId);
            Assert.Equal(voice, liked.VoiceId);
            Assert.Empty(await repository.ListAsync(user, [Guid.NewGuid()], default));
            await repository.SetAsync(other, voice, true, default);
            await repository.SetAsync(user, voice, false, default);
            await repository.SetAsync(user, voice, false, default);
        }
        await using (var scope = fixture.CreateScope())
        {
            var repository = scope.ServiceProvider.GetRequiredService<IVoiceLikeRepository>();
            Assert.Empty(await repository.ListAsync(user, [voice], default));
            Assert.Single(await repository.ListAsync(other, [voice], default));
        }
    }
}
