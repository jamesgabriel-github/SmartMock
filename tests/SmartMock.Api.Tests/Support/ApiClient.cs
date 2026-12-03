using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SmartMock.Api.Tests.Support;

/// <summary>A browser stand-in: keeps cookies, and sends the antiforgery header the way the React app does.</summary>
public sealed class ApiClient(HttpClient http) : IDisposable
{
    public const string Password = "correct horse battery";

    private string? _token;

    public ApiClient(WebApplicationFactory<Program> factory)
        : this(factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false,
        }))
    {
    }

    public HttpClient Http { get; } = http;

    /// <summary>The token is tied to the user, so call this again after logging in or out.</summary>
    public async Task<HttpResponseMessage> RefreshTokenAsync()
    {
        var response = await Http.GetAsync("/api/auth/antiforgery");
        response.EnsureSuccessStatusCode();
        var cookie = SetCookies(response).Single(c => c.StartsWith("XSRF-TOKEN=", StringComparison.Ordinal));
        _token = Uri.UnescapeDataString(cookie.Split(';')[0]["XSRF-TOKEN=".Length..]);
        return response;
    }

    public Task<HttpResponseMessage> PostAsync(string path, object? body = null, bool withToken = true) =>
        SendAsync(HttpMethod.Post, path, body, withToken);

    public Task<HttpResponseMessage> PutAsync(string path, object? body = null, bool withToken = true) =>
        SendAsync(HttpMethod.Put, path, body, withToken);

    public Task<HttpResponseMessage> PatchAsync(string path, object? body = null, bool withToken = true) =>
        SendAsync(HttpMethod.Patch, path, body, withToken);

    public Task<HttpResponseMessage> DeleteAsync(string path, bool withToken = true) =>
        SendAsync(HttpMethod.Delete, path, null, withToken);

    /// <summary>A POST with a body that isn't JSON, such as a file upload.</summary>
    public Task<HttpResponseMessage> PostContentAsync(string path, HttpContent content, bool withToken = true) =>
        SendContentAsync(HttpMethod.Post, path, content, withToken);

    private Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, object? body, bool withToken) =>
        SendContentAsync(method, path, body is null ? null : JsonContent.Create(body), withToken);

    private async Task<HttpResponseMessage> SendContentAsync(
        HttpMethod method, string path, HttpContent? content, bool withToken)
    {
        if (withToken && _token is null) await RefreshTokenAsync();

        var request = new HttpRequestMessage(method, path) { Content = content };
        if (withToken) request.Headers.Add("X-XSRF-TOKEN", _token);
        return await Http.SendAsync(request);
    }

    /// <summary>Signs up a new account, which also logs this client in.</summary>
    public async Task<string> RegisterAsync(string? email = null)
    {
        email ??= NewEmail();
        var response = await PostAsync("/api/auth/register", Registration(email));
        response.EnsureSuccessStatusCode();
        await RefreshTokenAsync();
        return email;
    }

    public static string NewEmail() => $"{Guid.NewGuid():N}@example.com";

    public static Dictionary<string, object?> Registration(string? email = null) => new()
    {
        ["displayName"] = "Ana Reyes",
        ["email"] = email ?? NewEmail(),
        ["password"] = Password,
        ["birthdate"] = "2008-06-12",
    };

    public static IEnumerable<string> SetCookies(HttpResponseMessage response) =>
        response.Headers.TryGetValues("Set-Cookie", out var values) ? values : [];

    public static async Task<JsonElement> JsonAsync(HttpResponseMessage response) =>
        await response.Content.ReadFromJsonAsync<JsonElement>();

    public static async Task<string?> CodeAsync(HttpResponseMessage response)
    {
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        return (await JsonAsync(response)).GetProperty("code").GetString();
    }

    public void Dispose() => Http.Dispose();
}
