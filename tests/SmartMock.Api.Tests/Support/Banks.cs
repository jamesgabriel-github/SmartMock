using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace SmartMock.Api.Tests.Support;

/// <summary>Banks and questions made through the API, and looked up in the database.</summary>
public static class Banks
{
    public const string All = "/api/banks";

    public static string Bank(long id) => $"{All}/{id}";

    public static string Questions(long bankId) => $"{All}/{bankId}/questions";

    public static string MarkAllReady(long bankId) => $"{All}/{bankId}/questions/mark-all-ready";

    public static string MarkReady(long bankId) => $"{All}/{bankId}/questions/mark-ready";

    public static string DeleteQuestions(long bankId) => $"{All}/{bankId}/questions/delete";

    public static string Question(long id) => $"/api/questions/{id}";

    public static string Status(long id) => $"/api/questions/{id}/status";

    public static object Objective(
        string prompt = "Who became the first President of the Philippines in 1899?",
        string answer = "Emilio Aguinaldo",
        string[]? wrongOptions = null,
        string? explanation = null) => new
    {
        format = "objective",
        prompt,
        answer,
        wrongOptions = wrongOptions ?? ["José Rizal", "Andres Bonifacio", "Apolinario Mabini"],
        explanation,
    };

    public static async Task<long> CreateBankAsync(this ApiClient client, string name = "Philippine History")
    {
        var response = await client.PostAsync(All, new { name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ApiClient.JsonAsync(response)).GetProperty("id").GetInt64();
    }

    public static async Task<JsonElement> CreateQuestionAsync(this ApiClient client, long bankId, object? input = null)
    {
        var response = await client.PostAsync(Questions(bankId), input ?? Objective());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ApiClient.JsonAsync(response);
    }

    public static async Task<JsonElement> GetJsonAsync(this ApiClient client, string path)
    {
        var response = await client.Http.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ApiClient.JsonAsync(response);
    }

    public static Task<Data.Bank?> BankRowAsync(this DatabaseFixture app, long id) =>
        app.QueryAsync(db => db.Banks.AsNoTracking().SingleOrDefaultAsync(b => b.Id == id));

    public static Task<Data.Question?> QuestionRowAsync(this DatabaseFixture app, long id) =>
        app.QueryAsync(db => db.Questions.AsNoTracking().SingleOrDefaultAsync(q => q.Id == id));

    public static Task<Guid> UserIdAsync(this DatabaseFixture app, string email) =>
        app.QueryAsync(db => db.Users.Where(u => u.Email == email).Select(u => u.Id).SingleAsync());

    /// <summary>Drafts come from the generator, which doesn't exist yet, so tests set the status here.</summary>
    public static Task<int> MakeDraftAsync(this DatabaseFixture app, long questionId) =>
        app.QueryAsync(db => db.Questions
            .Where(q => q.Id == questionId)
            .ExecuteUpdateAsync(changes => changes.SetProperty(q => q.Status, Data.QuestionStatus.Draft)));

    /// <summary>A draft with no answer, as an import leaves one the paper gave no answer for.</summary>
    public static Task<int> MakeUnansweredDraftAsync(this DatabaseFixture app, long questionId) =>
        app.QueryAsync(db => db.Questions
            .Where(q => q.Id == questionId)
            .ExecuteUpdateAsync(changes => changes
                .SetProperty(q => q.Status, Data.QuestionStatus.Draft)
                .SetProperty(q => q.Answer, "")));

    /// <summary>The problem's code and the codes for one field.</summary>
    public static async Task AssertInvalidAsync(HttpResponseMessage response, string field, string code)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ApiClient.JsonAsync(response);
        Assert.Equal("validation_failed", problem.GetProperty("code").GetString());
        Assert.Equal(code, problem.GetProperty("errors").GetProperty(field)[0].GetString());
    }

    public static async Task AssertNotFoundAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("not_found", await ApiClient.CodeAsync(response));
    }
}
