using System.Net;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

[Collection(DatabaseCollection.Name)]
public class LoginTests(DatabaseFixture app)
{
    private const string Login = "/api/auth/login";
    private const string Logout = "/api/auth/logout";
    private const string LoginCookie = ".AspNetCore.Identity.Application=";

    private async Task<string> ExistingAccountAsync()
    {
        using var client = app.CreateClient();
        return await client.RegisterAsync();
    }

    private static string LoginCookieOf(HttpResponseMessage response) =>
        ApiClient.SetCookies(response).Single(c => c.StartsWith(LoginCookie, StringComparison.Ordinal)).ToLowerInvariant();

    [Fact]
    public async Task Logs_in_with_the_right_password()
    {
        var email = await ExistingAccountAsync();
        using var client = app.CreateClient();

        var response = await client.PostAsync(Login, new { email = $"  {email.ToUpperInvariant()} ", password = ApiClient.Password });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(email, (await ApiClient.JsonAsync(response)).GetProperty("email").GetString());
        Assert.Equal(HttpStatusCode.OK, (await client.Http.GetAsync("/api/me")).StatusCode);
    }

    [Fact]
    public async Task A_wrong_password_and_an_unknown_email_look_the_same()
    {
        var email = await ExistingAccountAsync();
        using var client = app.CreateClient();

        foreach (var body in new object[]
        {
            new { email, password = "not the password" },
            new { email = ApiClient.NewEmail(), password = ApiClient.Password },
            new { },
        })
        {
            var response = await client.PostAsync(Login, body);

            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            Assert.Equal("login_failed", await ApiClient.CodeAsync(response));
        }

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.Http.GetAsync("/api/me")).StatusCode);
    }

    [Fact]
    public async Task Five_wrong_passwords_lock_the_account_even_for_the_right_one()
    {
        var email = await ExistingAccountAsync();
        using var client = app.CreateClient();

        for (var attempt = 1; attempt <= 4; attempt++)
        {
            var wrong = await client.PostAsync(Login, new { email, password = "not the password" });
            Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        }

        var fifth = await client.PostAsync(Login, new { email, password = "not the password" });
        var right = await client.PostAsync(Login, new { email, password = ApiClient.Password });

        Assert.Equal(HttpStatusCode.Locked, fifth.StatusCode);
        Assert.Equal(HttpStatusCode.Locked, right.StatusCode);
        Assert.Equal("locked_out", await ApiClient.CodeAsync(right));
    }

    [Fact]
    public async Task The_login_cookie_ends_with_the_browser_unless_asked_to_stay()
    {
        var email = await ExistingAccountAsync();
        using var client = app.CreateClient();

        var response = await client.PostAsync(Login, new { email, password = ApiClient.Password });

        Assert.DoesNotContain("expires=", LoginCookieOf(response));
    }

    [Fact]
    public async Task Keep_me_logged_in_gives_the_cookie_14_days()
    {
        var email = await ExistingAccountAsync();
        using var client = app.CreateClient();

        var response = await client.PostAsync(Login, new { email, password = ApiClient.Password, keepLoggedIn = true });

        var expires = LoginCookieOf(response).Split("; ").Single(part => part.StartsWith("expires=", StringComparison.Ordinal));
        var days = DateTimeOffset.Parse(expires["expires=".Length..], System.Globalization.CultureInfo.InvariantCulture)
            - DateTimeOffset.UtcNow;
        Assert.InRange(days.TotalDays, 13.9, 14.1);
    }

    [Fact]
    public async Task Cookies_are_secure_and_only_the_token_cookie_is_readable()
    {
        var email = await ExistingAccountAsync();
        using var client = app.CreateClient();

        var tokens = ApiClient.SetCookies(await client.RefreshTokenAsync()).Select(c => c.ToLowerInvariant()).ToList();
        var login = LoginCookieOf(await client.PostAsync(Login, new { email, password = ApiClient.Password }));

        var antiforgery = tokens.Single(c => c.StartsWith(".aspnetcore.antiforgery.", StringComparison.Ordinal));
        var readable = tokens.Single(c => c.StartsWith("xsrf-token=", StringComparison.Ordinal));
        foreach (var cookie in new[] { login, antiforgery, readable })
        {
            Assert.Contains("; secure", cookie);
            Assert.Contains("; samesite=lax", cookie);
        }

        Assert.Contains("; httponly", login);
        Assert.Contains("; httponly", antiforgery);
        Assert.DoesNotContain("httponly", readable);
    }

    [Fact]
    public async Task Log_out_ends_the_session()
    {
        using var client = app.CreateClient();
        await client.RegisterAsync();

        var response = await client.PostAsync(Logout);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.Http.GetAsync("/api/me")).StatusCode);
    }

    [Theory]
    [InlineData("/api/auth/register")]
    [InlineData("/api/auth/login")]
    [InlineData("/api/auth/logout")]
    public async Task A_post_without_the_antiforgery_header_is_refused(string path)
    {
        using var client = app.CreateClient();
        await client.RegisterAsync(); // signed in, so logout gets as far as the antiforgery check

        var response = await client.PostAsync(path, ApiClient.Registration(), withToken: false);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
        Assert.Equal(HttpStatusCode.OK, (await client.Http.GetAsync("/api/me")).StatusCode);
    }

    [Fact]
    public async Task A_token_from_before_logging_in_no_longer_works()
    {
        var email = await ExistingAccountAsync();
        using var client = app.CreateClient();
        await client.PostAsync(Login, new { email, password = ApiClient.Password });

        // The client still holds the token it fetched while signed out.
        var response = await client.PostAsync(Logout);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("antiforgery_failed", await ApiClient.CodeAsync(response));
    }
}
