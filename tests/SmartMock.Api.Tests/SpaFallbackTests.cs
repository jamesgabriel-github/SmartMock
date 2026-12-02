using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SmartMock.Api.Tests;

/// <summary>The production setup: the API serves the React build, with a fallback to index.html.</summary>
public sealed class SpaFallbackTests : IDisposable
{
    private const string IndexHtml = "<!doctype html><title>SmartMock test page</title>";

    private readonly string _webRoot = Directory.CreateTempSubdirectory("smartmock-wwwroot-").FullName;
    private readonly WebApplicationFactory<Program> _factory;

    public SpaFallbackTests()
    {
        File.WriteAllText(Path.Combine(_webRoot, "index.html"), IndexHtml);
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder.UseWebRoot(_webRoot));
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/banks")]
    [InlineData("/s/K7QX-4M2P")]
    public async Task React_routes_get_index_html(string path)
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(IndexHtml, await response.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("/api")]
    [InlineData("/api/nope")]
    [InlineData("/api/nope/deeper.json")]
    [InlineData("/assets/missing.js")]
    public async Task Unknown_api_paths_and_missing_files_are_404(string path)
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    public void Dispose()
    {
        _factory.Dispose();
        Directory.Delete(_webRoot, recursive: true);
    }
}
