using System.Net;
using System.Net.Sockets;
using SmartMock.Api.Errors;

namespace SmartMock.Api.Sources.Web;

/// <summary>Looks up a host name. Tests swap in their own, so none of them asks a real server.</summary>
public interface IHostResolver
{
    Task<IPAddress[]> ResolveAsync(string host, CancellationToken cancellationToken);
}

public sealed class DnsHostResolver : IHostResolver
{
    public Task<IPAddress[]> ResolveAsync(string host, CancellationToken cancellationToken) =>
        Dns.GetHostAddressesAsync(host, cancellationToken);
}

/// <summary>The addresses behind a host, if all of them are public.</summary>
public sealed class AddressGuard(IHostResolver resolver)
{
    /// <exception cref="SourceException">url_private, or url_unreachable when the name leads nowhere.</exception>
    public async Task<IPAddress[]> ResolveAsync(string host, CancellationToken cancellationToken)
    {
        IPAddress[] addresses;
        if (IPAddress.TryParse(host, out var literal))
        {
            addresses = [literal];
        }
        else
        {
            try
            {
                addresses = await resolver.ResolveAsync(host, cancellationToken);
            }
            catch (Exception error) when (error is SocketException or ArgumentException)
            {
                throw new SourceException(ErrorCodes.UrlUnreachable, error);
            }
        }

        if (addresses.Length == 0) throw new SourceException(ErrorCodes.UrlUnreachable);

        // One internal address among them is enough: the connection could go to any of them.
        return addresses.All(PublicAddress.IsPublic) ? addresses : throw new SourceException(ErrorCodes.UrlPrivate);
    }
}
