using System.Reflection;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Shenok.Back.Api.Shared.Security;
using Shenok.Back.EngagementService.Api;
using Shenok.Back.EngagementService.Api.Controllers;
using Shenok.Back.EngagementService.Application.Common.Interfaces;
using Shenok.Back.EngagementService.Application.Favorites.UseCases.AddFavorite;
using Shenok.Back.EngagementService.Application.Favorites.UseCases.ListFavorites;
using Shenok.Back.EngagementService.Application.Favorites.UseCases.RemoveFavorite;
using Shenok.Back.EngagementService.Application.Follows.UseCases.FollowPage;
using Shenok.Back.EngagementService.Application.Follows.UseCases.UnfollowPage;
using Shenok.Back.EngagementService.Application.Listening.UseCases.GetListeningState;
using Shenok.Back.EngagementService.Application.Listening.UseCases.ReportProgress;
using Shenok.Back.EngagementService.Application.Playback.UseCases.CanPlay;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.CreatePlaylist;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.DeletePlaylist;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.GetPlaylist;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.ListPlaylists;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.RenamePlaylist;
using Shenok.Back.EngagementService.Application.Playlists.UseCases.ReplacePlaylistVoices;
using Shenok.Back.EngagementService.Application.Scans.UseCases.RegisterScan;
using Shenok.Back.EngagementService.Application.Store.UseCases.GetProduct;
using Shenok.Back.EngagementService.Application.Downloads.UseCases.CompleteDownload;
using Shenok.Back.EngagementService.Application.Downloads.UseCases.ListDownloads;
using Shenok.Back.EngagementService.Application.Downloads.UseCases.RequestDownload;
using Shenok.Back.EngagementService.Application.Library.UseCases.ListFollowing;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserBadges;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetUserListeningStats;
using Shenok.Back.EngagementService.Application.Profile.UseCases.GetWeeklyListeningGoal;
using Shenok.Back.EngagementService.Domain.Repositories;
using Shenok.Back.EngagementService.Application.Common;

namespace Shenok.Back.EngagementService.Api.Tests;

public sealed class EngagementApiSurfaceTests
{
    private static readonly string[] ExpectedRoutes =
    [
        "POST /internal/scans",
        "POST /internal/pages/{pageId:guid}/follow",
        "DELETE /internal/pages/{pageId:guid}/follow",
        "POST /internal/progress",
        "POST /internal/listening-state",
        "POST /internal/can-play",
        // Public (but internal-service-auth) endpoints
        "GET /favorites",
        "POST /favorites",
        "DELETE /favorites/{pageId:guid}",
        "GET /voice-likes",
        "POST /voices/{voiceId:guid}/like",
        "DELETE /voices/{voiceId:guid}/like",
        "GET /playlists",
        "POST /playlists",
        "GET /playlists/{playlistId:guid}",
        "PUT /playlists/{playlistId:guid}",
        "PUT /playlists/{playlistId:guid}/voices",
        "DELETE /playlists/{playlistId:guid}",
        "GET /downloads",
        "POST /downloads",
        "POST /downloads/{voiceId:guid}/complete",
        "GET /store/products/{pageId:guid}",
        "GET /library/following",
        // User profile
        "GET /internal/users/{userId:guid}/badges",
        "GET /internal/users/{userId:guid}/listening-stats",
        "GET /internal/users/{userId:guid}/weekly-goal"
    ];

    [Fact]
    public void Every_endpoint_is_internal_and_controllers_take_use_cases()
    {
        var assembly = typeof(InternalScansController).Assembly;
        Assert.DoesNotContain(assembly.GetTypes(), type => type.Name.Contains("WeatherForecast", StringComparison.Ordinal));
        Assert.DoesNotContain(
            assembly.GetReferencedAssemblies(),
            name => name.Name?.Contains("Akka", StringComparison.OrdinalIgnoreCase) == true);

        var controllers = assembly.GetTypes()
            .Where(type => type is { IsClass: true, IsAbstract: false } && typeof(ControllerBase).IsAssignableFrom(type))
            .ToArray();
        Assert.NotEmpty(controllers);

        var routes = new List<string>();
        foreach (var controller in controllers)
        {
            Assert.NotNull(controller.GetCustomAttribute<InternalServiceAttribute>());
            foreach (var parameter in controller.GetConstructors().Single().GetParameters())
            {
                Assert.True(
                    parameter.ParameterType.Name.EndsWith("UseCase", StringComparison.Ordinal)
                    || parameter.ParameterType == typeof(ICallerContextAccessor),
                    $"{controller.Name} depends on {parameter.ParameterType.Name}.");
            }

            var routePrefix = controller.GetCustomAttribute<RouteAttribute>()?.Template ?? "";
            foreach (var method in controller.GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly))
            {
                var http = method.GetCustomAttributes().OfType<HttpMethodAttribute>().SingleOrDefault();
                if (http is null)
                    continue;

                Assert.NotNull(method.GetCustomAttribute<InternalServiceAttribute>() ?? controller.GetCustomAttribute<InternalServiceAttribute>());
                var template = http.Template ?? "";
                var fullRoute = CombineRoute(routePrefix, template);
                routes.Add($"{http.HttpMethods.Single()} {fullRoute}");
            }
        }

        Assert.Equal(ExpectedRoutes.OrderBy(route => route, StringComparer.Ordinal), routes.OrderBy(route => route, StringComparer.Ordinal));
    }

    private static string CombineRoute(string prefix, string template)
    {
        if (string.IsNullOrEmpty(prefix))
            return template.StartsWith('/') ? template : "/" + template;
        if (string.IsNullOrEmpty(template))
            return prefix.StartsWith('/') ? prefix : "/" + prefix;
        var p = prefix.TrimEnd('/');
        var t = template.TrimStart('/');
        return "/" + p + "/" + t;
    }

    [Fact]
    public void Every_use_case_request_has_a_validator()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            [InternalCaller.ApiKeyConfigurationPath] = "engagement-test-key"
        }).Build();
        var services = new ServiceCollection();

        EngagementHost.AddServices(services, configuration, includeInfrastructure: false);

        // Register all fake repositories as singletons AFTER adding use cases
        var memory = new EngagementMemory();
        services.AddSingleton<IScanReceiptRepository>(new MemoryReceipts(memory));
        services.AddSingleton<IUserPageRelationshipRepository>(new MemoryRelationships(memory));
        services.AddSingleton<IListeningRecordRepository>(new MemoryListening(memory));
        services.AddSingleton<IPlaySessionRepository>(new MemorySessions(memory));
        services.AddSingleton<IFavoriteRepository>(new MemoryFavorites(memory));
        services.AddSingleton<IVoiceLikeRepository, MemoryVoiceLikes>();
        services.AddSingleton<IPlaylistRepository>(new MemoryPlaylists(memory));
        services.AddSingleton<IDownloadRepository>(new MemoryDownloads(memory));
        services.AddSingleton<IStoreRepository>(new MemoryStore(memory));

        // Register fake IContentCounters
        services.AddSingleton<IContentCounters>(new FakeContentCounters());

        // Register IOptions<EngagementOptions>
        services.AddSingleton(Options.Create(new EngagementOptions()));

        using var provider = services.BuildServiceProvider();
        Assert.NotNull(provider.GetService<IValidator<RegisterScanRequest>>());
        Assert.NotNull(provider.GetService<IValidator<FollowPageRequest>>());
        Assert.NotNull(provider.GetService<IValidator<UnfollowPageRequest>>());
        Assert.NotNull(provider.GetService<IValidator<ReportProgressRequest>>());
        Assert.NotNull(provider.GetService<IValidator<GetListeningStateRequest>>());
        Assert.NotNull(provider.GetService<IValidator<CanPlayRequest>>());
        Assert.NotNull(provider.GetService<IValidator<AddFavoriteRequest>>());
        Assert.NotNull(provider.GetService<IValidator<ListFavoritesRequest>>());
        Assert.NotNull(provider.GetService<IValidator<RemoveFavoriteRequest>>());
        Assert.NotNull(provider.GetService<IValidator<CreatePlaylistRequest>>());
        Assert.NotNull(provider.GetService<IValidator<ListPlaylistsRequest>>());
        Assert.NotNull(provider.GetService<IValidator<GetPlaylistRequest>>());
        Assert.NotNull(provider.GetService<IValidator<RenamePlaylistRequest>>());
        Assert.NotNull(provider.GetService<IValidator<ReplacePlaylistVoicesRequest>>());
        Assert.NotNull(provider.GetService<IValidator<DeletePlaylistRequest>>());
        Assert.NotNull(provider.GetService<IValidator<RequestDownloadRequest>>());
        Assert.NotNull(provider.GetService<IValidator<ListDownloadsRequest>>());
        Assert.NotNull(provider.GetService<IValidator<CompleteDownloadRequest>>());
        Assert.NotNull(provider.GetService<IValidator<GetProductRequest>>());
        Assert.NotNull(provider.GetService<IValidator<ListFollowingRequest>>());
        Assert.NotNull(provider.GetService<IValidator<GetUserListeningStatsRequest>>());
        Assert.NotNull(provider.GetService<IValidator<GetUserBadgesRequest>>());
        Assert.NotNull(provider.GetService<IValidator<GetWeeklyListeningGoalRequest>>());
    }

    private sealed class FakeContentCounters : IContentCounters
    {
        public Task ApplySubscriberDeltaAsync(Guid userId, Guid pageId, int delta, Guid commandId, CancellationToken ct = default) => Task.CompletedTask;
        public Task DeliverPendingSubscriberAsync(Guid userId, Guid pageId, CancellationToken ct = default) => Task.CompletedTask;
        public Task ApplyPlayAsync(string playSessionId, Guid voiceId, Guid commandId, CancellationToken ct = default) => Task.CompletedTask;
        public Task DeliverPendingPlayAsync(string playSessionId, CancellationToken ct = default) => Task.CompletedTask;
    }
}
