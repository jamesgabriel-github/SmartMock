using System.Net;
using System.Net.Sockets;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Errors;

namespace SmartMock.Api.Sources.Web;

/// <summary>What a web address answered with, and the address that answered after any redirects.</summary>
public sealed record WebDownload(Uri Address, byte[] Body, string? MediaType, string? CharSet);

/// <summary>
/// Downloads a public web page under the URL import rules in CLAUDE.md. Redirects are followed here, so every
/// address on the way is checked, and the handler checks again as it connects. It keeps its own HttpClient
/// rather than one from the factory, which would write each address to the log.
/// </summary>
public sealed class WebDownloader : IDisposable
{
    // Says who's asking and nothing more: no address, no email.
    private const string UserAgent = "SmartMock/1.0";

    private readonly HttpClient _http;
    private readonly AddressGuard _guard;
    private readonly UrlImportOptions _rules;

    public WebDownloader(HttpMessageHandler handler, AddressGuard guard, IOptions<UrlImportOptions> rules)
    {
        // The time limit below covers the redirects too.
        _http = new HttpClient(handler) { Timeout = Timeout.InfiniteTimeSpan };
        _guard = guard;
        _rules = rules.Value;
    }

    /// <summary>
    /// The real handler. It connects only to an address it has just checked, so a name that changes where it
    /// points between the check and the connection gets nowhere. No proxy, which would do the connecting itself,
    /// and no cookies.
    /// </summary>
    public static SocketsHttpHandler PublicOnlyHandler(AddressGuard guard) => new()
    {
        AllowAutoRedirect = false,
        UseProxy = false,
        UseCookies = false,
        AutomaticDecompression = DecompressionMethods.All,
        ConnectCallback = (context, cancellationToken) => ConnectAsync(guard, context.DnsEndPoint, cancellationToken),
    };

    /// <exception cref="SourceException">One of the url_ codes.</exception>
    public async Task<WebDownload> DownloadAsync(Uri address, CancellationToken cancellationToken)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(TimeSpan.FromSeconds(_rules.TimeoutSeconds));

        try
        {
            return await FollowAsync(address, limit.Token);
        }
        catch (OperationCanceledException error) when (!cancellationToken.IsCancellationRequested)
        {
            throw new SourceException(ErrorCodes.UrlUnreachable, error);
        }
        // The check made while connecting comes back wrapped.
        catch (HttpRequestException error) when (error.InnerException is SourceException refused)
        {
            throw new SourceException(refused.Code, error);
        }
        catch (Exception error) when (error is HttpRequestException or IOException or InvalidDataException)
        {
            throw new SourceException(ErrorCodes.UrlUnreachable, error);
        }
    }

    public void Dispose() => _http.Dispose();

    private async Task<WebDownload> FollowAsync(Uri address, CancellationToken cancellationToken)
    {
        for (var redirects = 0; ; redirects++)
        {
            await _guard.ResolveAsync(address.IdnHost, cancellationToken);

            using var request = new HttpRequestMessage(HttpMethod.Get, address);
            request.Headers.UserAgent.ParseAdd(UserAgent);
            request.Headers.Accept.ParseAdd("text/html,application/xhtml+xml,application/pdf,*/*;q=0.8");

            using var response = await _http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);

            if ((int)response.StatusCode is 301 or 302 or 303 or 307 or 308)
            {
                if (redirects >= _rules.MaxRedirects || response.Headers.Location is not { } location)
                {
                    throw new SourceException(ErrorCodes.UrlUnreachable);
                }

                var (next, error) = WebAddress.Read(new Uri(address, location).AbsoluteUri);
                address = next ?? throw new SourceException(error!);
                continue;
            }

            if (!response.IsSuccessStatusCode) throw new SourceException(ErrorCodes.UrlUnreachable);

            var body = await ReadAsync(response.Content, cancellationToken);
            var type = response.Content.Headers.ContentType;
            return new WebDownload(address, body, type?.MediaType, type?.CharSet);
        }
    }

    // Counted as it arrives, after unpacking, since a server needn't say how big its answer is.
    private async Task<byte[]> ReadAsync(HttpContent content, CancellationToken cancellationToken)
    {
        if (content.Headers.ContentLength > _rules.MaxBytes) throw new SourceException(ErrorCodes.UrlTooLarge);

        await using var stream = await content.ReadAsStreamAsync(cancellationToken);
        using var body = new MemoryStream();
        var buffer = new byte[81920];
        int read;
        while ((read = await stream.ReadAsync(buffer, cancellationToken)) > 0)
        {
            if (body.Length + read > _rules.MaxBytes) throw new SourceException(ErrorCodes.UrlTooLarge);
            body.Write(buffer, 0, read);
        }

        return body.ToArray();
    }

    private static async ValueTask<Stream> ConnectAsync(
        AddressGuard guard, DnsEndPoint endpoint, CancellationToken cancellationToken)
    {
        var addresses = await guard.ResolveAsync(endpoint.Host.Trim('[', ']'), cancellationToken);
        var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try
        {
            await socket.ConnectAsync(addresses, endpoint.Port, cancellationToken);
            return new NetworkStream(socket, ownsSocket: true);
        }
        catch
        {
            socket.Dispose();
            throw;
        }
    }
}
