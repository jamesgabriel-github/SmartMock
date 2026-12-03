using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace SmartMock.Api.Tests.Support;

/// <summary>Sharing done through the API.</summary>
public static class Shares
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public static string Share(long bankId) => $"/api/banks/{bankId}/share";

    public static string Renew(long bankId) => $"{Share(bankId)}/renew";

    public static string Extend(long bankId) => $"{Share(bankId)}/extend";

    public static string Preview(string code) => $"/api/shared/{code}";

    public static string Tests(string code) => $"{Preview(code)}/tests";

    public static string Copy(string code) => $"{Preview(code)}/copy";

    /// <summary>A well-formed code that no bank has: random ones don't start with six Zs.</summary>
    public static string Wrong(int number = 0) => $"ZZZZZZ{Alphabet[number / 32 % 32]}{Alphabet[number % 32]}";

    /// <summary>The body of POST /api/shared/{code}/tests.</summary>
    public static Dictionary<string, object?> Settings(int count = 1, string mode = "practice", string delivery = "text")
    {
        var settings = Attempts.Settings(0, count, mode: mode, delivery: delivery);
        settings.Remove("bankId");
        return settings;
    }

    /// <summary>Turns sharing on and gives what the owner gets back.</summary>
    public static async Task<JsonElement> ShareAsync(this ApiClient client, long bankId)
    {
        var response = await client.PostAsync(Share(bankId));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ApiClient.JsonAsync(response);
    }

    public static string Code(this JsonElement share) => share.GetProperty("code").GetString()!;

    /// <summary>A bank with one Ready question, shared.</summary>
    public static async Task<(long BankId, string Code)> SharedBankAsync(
        this ApiClient client, string name = "Philippine History")
    {
        var bankId = await client.CreateBankAsync(name);
        await client.CreateQuestionAsync(bankId);
        return (bankId, (await client.ShareAsync(bankId)).Code());
    }

    public static async Task<long> CopyAsync(this ApiClient client, string code)
    {
        var response = await client.PostAsync(Copy(code));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ApiClient.JsonAsync(response)).GetProperty("bankId").GetInt64();
    }

    public static async Task<JsonElement> StartSharedAsync(
        this ApiClient client, string code, Dictionary<string, object?>? settings = null)
    {
        var response = await client.PostAsync(Tests(code), settings ?? Settings());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ApiClient.JsonAsync(response);
    }

    /// <summary>The preview, a new test and a copy all say the code doesn't work.</summary>
    public static async Task AssertDeadAsync(this ApiClient client, string code)
    {
        await AssertRefusedAsync(
            await client.Http.GetAsync(Preview(code)), HttpStatusCode.NotFound, "share_not_found");
        await AssertRefusedAsync(
            await client.PostAsync(Tests(code), Settings()), HttpStatusCode.NotFound, "share_not_found");
        await AssertRefusedAsync(await client.PostAsync(Copy(code)), HttpStatusCode.NotFound, "share_not_found");
    }

    public static async Task AssertRefusedAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(code, await ApiClient.CodeAsync(response));
    }

    /// <summary>The API with a clock the test sets. Moving it more than 14 days past a log in ends the login.</summary>
    public static WebApplicationFactory<Program> Clocked(this DatabaseFixture app, TimeProvider clock) =>
        app.Factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services => services.AddSingleton(clock)));

    /// <summary>Logs a user back in, such as after the clock has moved past their login.</summary>
    public static async Task LogInAsync(this ApiClient client, string email)
    {
        // The old token was for a user who is no longer signed in.
        await client.RefreshTokenAsync();
        var response = await client.PostAsync("/api/auth/login", new { email, password = ApiClient.Password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await client.RefreshTokenAsync();
    }
}
