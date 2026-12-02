using SmartMock.Api.Errors;

namespace SmartMock.Api.Sources.Web;

/// <summary>A web address as typed, or as a redirect gives it.</summary>
public static class WebAddress
{
    public const int MaxLength = 2000;

    /// <summary>Returns the address, or the code saying why it won't do. Where it leads is
    /// <see cref="AddressGuard"/>'s business.</summary>
    public static (Uri? Value, string? Error) Read(string text)
    {
        if (text.Length > MaxLength || !Uri.TryCreate(text, UriKind.Absolute, out var uri))
        {
            return (null, ErrorCodes.UrlInvalid);
        }

        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) return (null, ErrorCodes.UrlScheme);

        // A name and password in an address would be sent along, and kept with the source.
        return uri.Host.Length == 0 || uri.UserInfo.Length > 0 ? (null, ErrorCodes.UrlInvalid) : (uri, null);
    }
}
