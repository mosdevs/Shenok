using System.Net;
using System.Net.Sockets;

namespace Shenok.Back.Gateway.Api;

/// <summary>اجازهٔ دسترسی مرورگر Expo از میزبان محلی و شبکهٔ خصوصی، فقط در محیط توسعه.</summary>
internal static class ExpoDevelopmentOrigin
{
    public static bool IsAllowed(string origin)
    {
        if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri)
            || uri.Scheme is not ("http" or "https")
            || !string.IsNullOrEmpty(uri.UserInfo)
            || uri.AbsolutePath != "/"
            || !string.IsNullOrEmpty(uri.Query)
            || !string.IsNullOrEmpty(uri.Fragment))
            return false;

        if (uri.IsLoopback)
            return true;

        if (!IPAddress.TryParse(uri.DnsSafeHost, out var address))
            return false;

        var bytes = address.GetAddressBytes();
        if (address.AddressFamily == AddressFamily.InterNetwork)
            return bytes[0] == 10
                || (bytes[0] == 172 && bytes[1] is >= 16 and <= 31)
                || (bytes[0] == 192 && bytes[1] == 168);

        return address.IsIPv6LinkLocal || (bytes[0] & 0xfe) == 0xfc;
    }
}
