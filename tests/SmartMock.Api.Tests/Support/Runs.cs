using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Sources;

namespace SmartMock.Api.Tests.Support;

/// <summary>Stands in for Hangfire: it notes what was queued, and the test runs the job when it likes.</summary>
public sealed class FakeQueue : IGenerationQueue
{
    public ConcurrentQueue<long> Queued { get; } = new();

    public void Enqueue(long sourceId) => Queued.Enqueue(sourceId);
}

/// <summary>Generation runs made through the API.</summary>
public static class Runs
{
    public static string Start(long bankId) => $"/api/banks/{bankId}/sources";

    public static string Source(long id) => $"/api/sources/{id}";

    public static string Drafts(long id) => $"/api/sources/{id}/drafts";

    public static async Task<HttpResponseMessage> UploadAsync(
        this ApiClient client, long bankId, string fileName, byte[] content, bool withToken = true)
    {
        var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        form.Add(file, "file", fileName);
        return await client.PostContentAsync(Start(bankId), form, withToken);
    }

    public static async Task<long> StartedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        return (await ApiClient.JsonAsync(response)).GetProperty("sourceId").GetInt64();
    }

    public static async Task<long> StartTextAsync(this ApiClient client, long bankId, string? text = null) =>
        await StartedAsync(await client.PostAsync(Start(bankId), new { kind = "text", text = text ?? Documents.Lesson }));

    public static async Task<long> StartUrlAsync(this ApiClient client, long bankId, string url) =>
        await StartedAsync(await client.PostAsync(Start(bankId), new { kind = "url", url }));

    public static async Task RunJobAsync(this DatabaseFixture app, long sourceId)
    {
        await using var scope = app.Factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<GenerateFromSourceJob>().RunAsync(sourceId, CancellationToken.None);
    }

    /// <summary>Runs the job and asks the API how it went.</summary>
    public static async Task<JsonElement> FinishAsync(this DatabaseFixture app, ApiClient client, long sourceId)
    {
        await app.RunJobAsync(sourceId);
        return await client.GetJsonAsync(Source(sourceId));
    }

    public static Task<Data.Source?> SourceRowAsync(this DatabaseFixture app, long id) =>
        app.QueryAsync(db => db.Sources.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id));

    public static string UploadPath(this DatabaseFixture app, long sourceId) =>
        app.Factory.Services.GetRequiredService<UploadStore>().PathFor(sourceId);

    public static byte[] Utf8(string text) => Encoding.UTF8.GetBytes(text);
}
