using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace SmartMock.Api.Tests.Support;

/// <summary>Tests made through the API, and looked up in the database.</summary>
public static class Attempts
{
    public const string All = "/api/attempts";

    /// <summary>The body of POST /api/attempts. Unshuffled, so questions come oldest first.</summary>
    public static Dictionary<string, object?> Settings(
        long bankId,
        int count = 1,
        string style = "multipleChoice",
        string mode = "practice",
        bool shuffle = false,
        int? timerMinutes = null,
        string delivery = "text") => new()
    {
        ["bankId"] = bankId,
        ["style"] = style,
        ["mode"] = mode,
        ["count"] = count,
        ["shuffle"] = shuffle,
        ["timerMinutes"] = timerMinutes,
        ["delivery"] = delivery,
    };

    public static async Task<JsonElement> StartTestAsync(this ApiClient client, Dictionary<string, object?> settings)
    {
        var response = await client.PostAsync(All, settings);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ApiClient.JsonAsync(response);
    }

    public static object Enumeration(
        string prompt = "Name the three branches of the Philippine government.",
        string[]? items = null) => new
    {
        format = "enumeration",
        prompt,
        items = items ?? ["Executive", "Legislative", "Judicial"],
    };

    public static object TrueFalse(string prompt = "Noli Me Tangere was published in 1887.", string answer = "True") =>
        new { format = "trueFalse", prompt, answer };

    public static Task<Data.Attempt?> AttemptRowAsync(this DatabaseFixture app, long id) =>
        app.QueryAsync(db => db.Attempts.AsNoTracking()
            .Include(a => a.Answers.OrderBy(answer => answer.Position))
            .SingleOrDefaultAsync(a => a.Id == id));
}
