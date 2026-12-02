using System.Net;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Sources;
using SmartMock.Api.Sources.Web;

namespace SmartMock.Api.Tests;

public class PublicAddressTests
{
    [Theory]
    [InlineData("8.8.8.8")]
    [InlineData("93.184.216.34")]
    [InlineData("172.15.255.255")]
    [InlineData("172.32.0.1")]
    [InlineData("192.169.0.1")]
    [InlineData("100.128.0.1")]
    [InlineData("2606:4700:4700::1111")]
    [InlineData("::ffff:8.8.8.8")]
    public void These_are_public(string address) => Assert.True(PublicAddress.IsPublic(IPAddress.Parse(address)));

    [Theory]
    [InlineData("0.0.0.0")]
    [InlineData("10.0.0.1")]
    [InlineData("100.64.0.1")]
    [InlineData("127.0.0.1")]
    [InlineData("127.8.8.8")]
    [InlineData("168.63.129.16")]
    [InlineData("169.254.169.254")]
    [InlineData("172.16.0.1")]
    [InlineData("172.31.255.255")]
    [InlineData("192.0.0.1")]
    [InlineData("192.168.1.1")]
    [InlineData("198.18.0.1")]
    [InlineData("224.0.0.1")]
    [InlineData("255.255.255.255")]
    [InlineData("::")]
    [InlineData("::1")]
    [InlineData("::ffff:10.0.0.1")]
    [InlineData("::ffff:169.254.169.254")]
    [InlineData("64:ff9b::7f00:1")]
    [InlineData("fc00::1")]
    [InlineData("fd12:3456::1")]
    [InlineData("fe80::1")]
    [InlineData("ff02::1")]
    [InlineData("2001:db8::1")]
    [InlineData("2001::1")]
    [InlineData("2002:7f00:1::1")]
    public void These_are_not(string address) => Assert.False(PublicAddress.IsPublic(IPAddress.Parse(address)));

    [Fact]
    public async Task The_real_handler_will_not_connect_inside()
    {
        using var http = new HttpClient(WebDownloader.PublicOnlyHandler(new AddressGuard(new Answers("127.0.0.1"))));

        var error = await Assert.ThrowsAsync<HttpRequestException>(() => http.GetAsync("http://sneaky.example/"));

        Assert.Equal("url_private", Assert.IsType<SourceException>(error.InnerException).Code);
    }

    /// <summary>A name that points somewhere public when it's checked, and inside when it's connected to.</summary>
    [Fact]
    public async Task A_name_that_changes_between_the_check_and_the_connection_is_refused()
    {
        var guard = new AddressGuard(new Answers("93.184.216.34", "127.0.0.1"));
        using var downloader = new WebDownloader(
            WebDownloader.PublicOnlyHandler(guard), guard, Options.Create(new UrlImportOptions()));

        var error = await Assert.ThrowsAsync<SourceException>(
            () => downloader.DownloadAsync(new Uri("http://sneaky.example/"), CancellationToken.None));

        Assert.Equal("url_private", error.Code);
    }

    /// <summary>One answer per question, and then the last one for good.</summary>
    private sealed class Answers(params string[] addresses) : IHostResolver
    {
        private int _asked;

        public Task<IPAddress[]> ResolveAsync(string host, CancellationToken cancellationToken) =>
            Task.FromResult<IPAddress[]>([IPAddress.Parse(addresses[Math.Min(_asked++, addresses.Length - 1)])]);
    }
}
