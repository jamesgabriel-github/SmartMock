using System.Globalization;
using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Config;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

[Collection(DatabaseCollection.Name)]
public class RegisterTests(DatabaseFixture app)
{
    private const string Register = "/api/auth/register";

    private DateOnly Today => app.Factory.Services.GetRequiredService<AppCalendar>().Today();

    private static string Iso(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    [Fact]
    public async Task Creates_the_account_and_signs_in()
    {
        using var client = app.CreateClient();
        var email = ApiClient.NewEmail();
        var body = ApiClient.Registration(email);
        body["displayName"] = "  Ana Marie Reyes ";

        var response = await client.PostAsync(Register, body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var me = await ApiClient.JsonAsync(response);
        Assert.Equal(
            ["id", "displayName", "firstName", "email", "age", "language", "importLimits"],
            me.EnumerateObject().Select(p => p.Name));
        var limits = me.GetProperty("importLimits");
        Assert.Equal(["maxPhotos", "maxOcrPages", "maxPhotoMb"], limits.EnumerateObject().Select(p => p.Name));
        Assert.All(limits.EnumerateObject(), limit => Assert.Equal(10, limit.Value.GetInt32()));
        Assert.Equal("Ana Marie Reyes", me.GetProperty("displayName").GetString());
        Assert.Equal("Ana", me.GetProperty("firstName").GetString());
        Assert.Equal(email, me.GetProperty("email").GetString());
        Assert.Equal("en", me.GetProperty("language").GetString());
        Assert.True(me.GetProperty("age").GetInt32() >= 18);

        var again = await client.Http.GetAsync("/api/me");
        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
    }

    [Fact]
    public async Task Refuses_someone_under_13_and_saves_nothing()
    {
        using var client = app.CreateClient();
        var email = ApiClient.NewEmail();
        var body = ApiClient.Registration(email);
        body["birthdate"] = Iso(Today.AddYears(-13).AddDays(1));

        var response = await client.PostAsync(Register, body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ApiClient.JsonAsync(response);
        Assert.Equal("validation_failed", problem.GetProperty("code").GetString());
        Assert.Equal("too_young", problem.GetProperty("errors").GetProperty("birthdate")[0].GetString());
        Assert.False(await app.QueryAsync(db => db.Users.AnyAsync(u => u.Email == email)));
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.Http.GetAsync("/api/me")).StatusCode);
    }

    [Fact]
    public async Task Accepts_someone_who_turns_13_today()
    {
        using var client = app.CreateClient();
        var body = ApiClient.Registration();
        body["birthdate"] = Iso(Today.AddYears(-13));

        var response = await client.PostAsync(Register, body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(13, (await ApiClient.JsonAsync(response)).GetProperty("age").GetInt32());
    }

    [Theory]
    [InlineData("displayName", "   ", "name_required")]
    [InlineData("displayName", "abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyzabcdefghi", "name_too_long")]
    [InlineData("email", "ana", "email_invalid")]
    [InlineData("email", "ana@school", "email_invalid")]
    [InlineData("password", "1234567", "password_too_short")]
    [InlineData("password", "        ", "password_too_short")]
    [InlineData("birthdate", "", "birthdate_required")]
    [InlineData("birthdate", "12/06/2008", "birthdate_invalid")]
    [InlineData("birthdate", "2008-02-30", "birthdate_invalid")]
    [InlineData("birthdate", "2999-01-01", "birthdate_invalid")]
    [InlineData("birthdate", "1850-01-01", "birthdate_invalid")]
    public async Task Names_the_field_that_is_wrong(string field, string value, string code)
    {
        using var client = app.CreateClient();
        var body = ApiClient.Registration();
        body[field] = value;

        var response = await client.PostAsync(Register, body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await ApiClient.JsonAsync(response)).GetProperty("errors");
        var error = Assert.Single(errors.EnumerateObject());
        Assert.Equal(field, error.Name);
        Assert.Equal(code, error.Value[0].GetString());
    }

    [Fact]
    public async Task An_empty_body_lists_every_field()
    {
        using var client = app.CreateClient();

        var response = await client.PostAsync(Register, new { });

        var errors = (await ApiClient.JsonAsync(response)).GetProperty("errors");
        Assert.Equal(["displayName", "email", "password", "birthdate"], errors.EnumerateObject().Select(p => p.Name));
    }

    [Fact]
    public async Task A_body_that_cannot_be_read_is_a_validation_problem()
    {
        using var client = app.CreateClient();

        var response = await client.PostAsync(Register, new { birthdate = 2008 });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("validation_failed", await ApiClient.CodeAsync(response));
    }

    [Fact]
    public async Task An_email_can_only_be_used_once_whatever_its_letter_case()
    {
        using var first = app.CreateClient();
        var email = await first.RegisterAsync();
        using var second = app.CreateClient();

        var response = await second.PostAsync(Register, ApiClient.Registration(email.ToUpperInvariant()));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("email_taken", await ApiClient.CodeAsync(response));
    }

    [Fact]
    public async Task An_email_with_an_apostrophe_works()
    {
        using var client = app.CreateClient();

        var response = await client.PostAsync(Register, ApiClient.Registration($"o'brien+{Guid.NewGuid():N}@example.com"));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Extra_values_in_the_body_are_ignored()
    {
        using var client = app.CreateClient();
        var chosen = Guid.NewGuid();
        var email = ApiClient.NewEmail();
        var body = ApiClient.Registration(email);
        body["id"] = chosen;
        body["userId"] = chosen;
        body["language"] = "tl";
        body["createdAt"] = "2000-01-01T00:00:00Z";

        var response = await client.PostAsync(Register, body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var user = await app.QueryAsync(db => db.Users.SingleAsync(u => u.Email == email));
        Assert.NotEqual(chosen, user.Id);
        Assert.Equal("en", user.Language);
        Assert.True(user.CreatedAt.Year > 2000);
    }

    [Fact]
    public async Task The_password_is_stored_only_as_a_hash()
    {
        using var client = app.CreateClient();
        var email = await client.RegisterAsync();

        var user = await app.QueryAsync(db => db.Users.SingleAsync(u => u.Email == email));

        Assert.False(string.IsNullOrEmpty(user.PasswordHash));
        Assert.DoesNotContain(ApiClient.Password, user.PasswordHash);
    }
}
