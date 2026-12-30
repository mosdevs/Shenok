using System.Net;
using Shenok.Back.Gateway.Api;

namespace Shenok.Back.Gateway.Api.Tests;

[Collection("Gateway API")]
public sealed class ExpoDevelopmentOriginTests(GatewayApiFixture api)
{
    [Theory]
    [InlineData("http://localhost:8081")]
    [InlineData("http://127.0.0.1:19006")]
    [InlineData("http://10.0.2.2:8081")]
    [InlineData("http://172.16.0.2:8081")]
    [InlineData("http://172.31.255.254:8081")]
    [InlineData("http://192.168.1.20:8081")]
    [InlineData("http://[::1]:8081")]
    [InlineData("https://[fd00::1]:8081")]
    [InlineData("http://[fe80::1]:8081")]
    public async Task Local_Expo_browser_can_complete_a_preflight_without_a_token(string origin)
    {
        using var request = new HttpRequestMessage(HttpMethod.Options, "/users/me");
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", "PATCH");
        request.Headers.Add("Access-Control-Request-Headers", "authorization,content-type");
        using var response = await api.Client.SendAsync(request);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(origin, Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.Contains("PATCH", response.Headers.GetValues("Access-Control-Allow-Methods"));
    }

    [Theory]
    [InlineData("https://example.com")]
    [InlineData("http://192.168.1.20.example.com:8081")]
    [InlineData("http://172.15.0.1:8081")]
    [InlineData("http://172.32.0.1:8081")]
    [InlineData("http://8.8.8.8:8081")]
    [InlineData("http://[2001:db8::1]:8081")]
    public async Task Public_browser_origins_are_not_granted_Cors_access(string origin)
    {
        using var request = new HttpRequestMessage(HttpMethod.Options, "/users/me");
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", "PATCH");
        using var response = await api.Client.SendAsync(request);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Theory]
    [InlineData("ftp://localhost")]
    [InlineData("http://user@192.168.1.20")]
    [InlineData("http://192.168.1.20/path")]
    [InlineData("http://192.168.1.20?query=1")]
    [InlineData("http://192.168.1.20#fragment")]
    [InlineData("null")]
    public void Invalid_origin_values_are_rejected(string origin) =>
        Assert.False(ExpoDevelopmentOrigin.IsAllowed(origin));
}
