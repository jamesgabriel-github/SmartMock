using System.Net;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

[Collection(DatabaseCollection.Name)]
public class PreferencesTests(DatabaseFixture app)
{
    private const string Preferences = "/api/me/preferences";

    private static async Task<string?> LanguageAsync(ApiClient client, string path = Preferences)
    {
        var response = await client.Http.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ApiClient.JsonAsync(response)).GetProperty("language").GetString();
    }

    private Task<string> SavedLanguageAsync(string email) =>
        app.QueryAsync(db => db.Users.Where(u => u.Email == email).Select(u => u.Language).SingleAsync());

    [Fact]
    public async Task A_new_account_is_in_English()
    {
        using var client = app.CreateClient();
        await client.RegisterAsync();

        Assert.Equal("en", await LanguageAsync(client));
    }

    [Theory]
    [InlineData("tl", "tl")]
    [InlineData(" tl ", "tl")]
    [InlineData("en", "en")]
    public async Task Saves_English_or_Tagalog(string sent, string saved)
    {
        using var client = app.CreateClient();
        var email = await client.RegisterAsync();

        var response = await client.PutAsync(Preferences, new { language = sent });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(saved, (await ApiClient.JsonAsync(response)).GetProperty("language").GetString());
        Assert.Equal(saved, await LanguageAsync(client));
        Assert.Equal(saved, await LanguageAsync(client, "/api/me"));
        Assert.Equal(saved, await SavedLanguageAsync(email));
    }

    [Fact]
    public async Task The_language_follows_the_account_to_another_browser()
    {
        using var first = app.CreateClient();
        var email = await first.RegisterAsync();
        await first.PutAsync(Preferences, new { language = "tl" });

        using var second = app.CreateClient();
        var login = await second.PostAsync("/api/auth/login", new { email, password = ApiClient.Password });

        Assert.Equal("tl", (await ApiClient.JsonAsync(login)).GetProperty("language").GetString());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("fr")]
    [InlineData("TL")]
    [InlineData("fil")]
    public async Task Refuses_any_other_language(string? sent)
    {
        using var client = app.CreateClient();
        var email = await client.RegisterAsync();
        await client.PutAsync(Preferences, new { language = "tl" });

        var response = await client.PutAsync(Preferences, new { language = sent });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ApiClient.JsonAsync(response);
        Assert.Equal("validation_failed", problem.GetProperty("code").GetString());
        Assert.Equal("language_invalid", problem.GetProperty("errors").GetProperty("language")[0].GetString());
        Assert.Equal("tl", await SavedLanguageAsync(email));
    }

    [Fact]
    public async Task Refuses_a_language_that_is_not_text()
    {
        using var client = app.CreateClient();
        var email = await client.RegisterAsync();

        var response = await client.PutAsync(Preferences, new { language = 1 });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("validation_failed", await ApiClient.CodeAsync(response));
        Assert.Equal("en", await SavedLanguageAsync(email));
    }

    [Fact]
    public async Task A_user_cannot_read_or_change_another_users_preferences()
    {
        using var ana = app.CreateClient();
        var anaEmail = await ana.RegisterAsync();
        using var ben = app.CreateClient();
        var benEmail = await ben.RegisterAsync();
        await ana.PutAsync(Preferences, new { language = "tl" });
        var anaId = await app.QueryAsync(db => db.Users.Where(u => u.Email == anaEmail).Select(u => u.Id).SingleAsync());

        // Ben reads and writes while naming Ana, in the query and in the body.
        var read = await LanguageAsync(ben, $"{Preferences}?userId={anaId}");
        var write = await ben.PutAsync($"{Preferences}?userId={anaId}", new { language = "en", userId = anaId, id = anaId });

        Assert.Equal("en", read);
        Assert.Equal(HttpStatusCode.OK, write.StatusCode);
        Assert.Equal("tl", await SavedLanguageAsync(anaEmail));
        Assert.Equal("en", await SavedLanguageAsync(benEmail));
    }

    [Fact]
    public async Task Preferences_need_a_signed_in_user()
    {
        using var client = app.CreateClient();

        var read = await client.Http.GetAsync(Preferences);
        var write = await client.PutAsync(Preferences, new { language = "tl" });

        Assert.Equal(HttpStatusCode.Unauthorized, read.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, write.StatusCode);
    }

    [Fact]
    public async Task A_put_without_the_antiforgery_header_is_refused()
    {
        using var client = app.CreateClient();
        var email = await client.RegisterAsync();

        var response = await client.PutAsync(Preferences, new { language = "tl" }, withToken: false);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
        Assert.Equal("en", await SavedLanguageAsync(email));
    }
}
