using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace SmartMock.Api.Tests.Support;

/// <summary>Importing a test paper through the API.</summary>
public static class Imports
{
    public const string FileText = "/api/imports/file-text";

    /// <summary>A short paper: one question with its answer marked, and one without an answer.</summary>
    public const string Paper =
        "1. Which planet is the largest in our solar system?\na. Earth\n*b. Jupiter\nc. Mars\nd. Venus\n"
        + "2. Which gas do plants take in from the air?\na. Oxygen\nb. Carbon dioxide\nc. Nitrogen";

    public static string Start(long bankId) => $"/api/banks/{bankId}/imports";

    public static MultipartFormDataContent Form(string fileName, byte[] content)
    {
        var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        form.Add(file, "file", fileName);
        return form;
    }

    public static Task<HttpResponseMessage> FileTextAsync(
        this ApiClient client, string fileName, byte[] content, bool withToken = true) =>
        client.PostContentAsync(FileText, Form(fileName, content), withToken);

    public static Task<HttpResponseMessage> ImportAsync(
        this ApiClient client, long bankId, string text = Paper, string from = "typed", string? label = null) =>
        client.PostAsync(Start(bankId), new { text, from, label });

    /// <summary>An import that worked: the source's id and the result.</summary>
    public static async Task<(long Source, JsonElement Result)> ImportedAsync(
        this ApiClient client, long bankId, string text = Paper, string from = "typed", string? label = null)
    {
        var response = await client.ImportAsync(bankId, text, from, label);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await ApiClient.JsonAsync(response);
        return (created.GetProperty("sourceId").GetInt64(), created.GetProperty("result"));
    }

    /// <summary>Imports a paper and saves every question as a draft. Gives them in the paper's order.</summary>
    public static async Task<(long Source, List<JsonElement> Drafts)> DraftsAsync(
        this ApiClient client, long bankId, string text = Paper, string from = "typed", string? label = null)
    {
        var (source, result) = await client.ImportedAsync(bankId, text, from, label);
        var all = Enumerable.Range(0, result.GetProperty("questions").GetArrayLength()).ToArray();
        var saved = await client.PostAsync(Runs.Drafts(source), new { indexes = all });
        Assert.Equal(HttpStatusCode.Created, saved.StatusCode);

        var questions = await client.GetJsonAsync(Banks.Questions(bankId));
        return (source, questions.EnumerateArray().ToList());
    }

    public static Task<int> SourceCountAsync(this DatabaseFixture app, long bankId) =>
        app.QueryAsync(db => db.Sources.CountAsync(s => s.BankId == bankId));

    public static List<string?> Strings(this JsonElement element, string name) =>
        element.GetProperty(name).EnumerateArray().Select(value => value.GetString()).ToList();
}
