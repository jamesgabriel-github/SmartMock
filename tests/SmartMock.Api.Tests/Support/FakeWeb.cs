using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Text;
using SmartMock.Api.Sources.Web;

namespace SmartMock.Api.Tests.Support;

/// <summary>A pretend internet: the names it knows, and the pages they serve. Nothing in it is real, so no
/// test sends anything out. Give each test its own host, since the tests share one.</summary>
public sealed class FakeWeb : HttpMessageHandler, IHostResolver
{
    public static readonly IPAddress Public = IPAddress.Parse("93.184.216.34");

    private readonly ConcurrentDictionary<string, IPAddress[]> _hosts = new(StringComparer.OrdinalIgnoreCase)
    {
        ["localhost"] = [IPAddress.Loopback, IPAddress.IPv6Loopback],
    };

    private readonly ConcurrentDictionary<string, Func<HttpResponseMessage>> _pages = new();

    /// <summary>Every address asked for.</summary>
    public ConcurrentQueue<Uri> Requests { get; } = new();

    /// <summary>A new host name that points at a public address, or at the ones given.</summary>
    public string NewHost(params string[] addresses)
    {
        var host = $"{Guid.NewGuid():N}.example";
        _hosts[host] = addresses.Length == 0 ? [Public] : [.. addresses.Select(IPAddress.Parse)];
        return host;
    }

    public void Serve(string url, Func<HttpResponseMessage> answer) => _pages[new Uri(url).AbsoluteUri] = answer;

    public void ServeHtml(string url, string html) => Serve(url, () => new HttpResponseMessage(HttpStatusCode.OK)
    {
        Content = new StringContent(html, Encoding.UTF8, "text/html"),
    });

    public void ServeBytes(string url, byte[] body, string mediaType) => Serve(url, () =>
    {
        var content = new ByteArrayContent(body);
        content.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = content };
    });

    public void Redirect(string url, string to) => Serve(url, () => new HttpResponseMessage(HttpStatusCode.Found)
    {
        Headers = { Location = new Uri(to, UriKind.RelativeOrAbsolute) },
    });

    public Task<IPAddress[]> ResolveAsync(string host, CancellationToken cancellationToken) =>
        _hosts.TryGetValue(host, out var addresses)
            ? Task.FromResult(addresses)
            : Task.FromException<IPAddress[]>(new SocketException((int)SocketError.HostNotFound));

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Requests.Enqueue(request.RequestUri!);
        return Task.FromResult(_pages.TryGetValue(request.RequestUri!.AbsoluteUri, out var answer)
            ? answer()
            : new HttpResponseMessage(HttpStatusCode.NotFound));
    }
}
