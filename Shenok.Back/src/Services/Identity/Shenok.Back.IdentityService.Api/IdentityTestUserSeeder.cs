using Shenok.Back.IdentityService.Application.Common.Interfaces;
using Shenok.Back.IdentityService.Domain.Aggregates.Users;
using Shenok.Back.IdentityService.Domain.Repositories;
using Shenok.Back.IdentityService.Domain.Services;

namespace Shenok.Back.IdentityService.Api;

internal static class IdentityTestUserSeeder
{
    public static async Task SeedAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        var users = services.GetRequiredService<IUserRepository>();
        var passwordHasher = services.GetRequiredService<IPasswordHasher>();
        var unitOfWork = services.GetRequiredService<IUnitOfWork>();

        var email = Email.Create("mos@gmail.com");
        var phone = PhoneNumber.Create("09306413538");
        var profile = UserProfile.Create("mos", "Mos");

        if (await users.ExistsByEmailAsync(email, cancellationToken)
            || await users.ExistsByPhoneAsync(phone, cancellationToken)
            || await users.ExistsByUsernameAsync(profile.Username, cancellationToken))
        {
            return;
        }

        var password = PasswordHash.FromHashedValue(passwordHasher.Hash("mOsi1140@"));
        var user = User.Register(email, phone, password, profile);
        user.Verify();

        await users.AddAsync(user, cancellationToken);
        await unitOfWork.SaveChanges(cancellationToken);
    }
}
