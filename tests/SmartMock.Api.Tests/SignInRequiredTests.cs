using System.Net;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using SmartMock.Api.Tests.Support;

namespace SmartMock.Api.Tests;

[Collection(DatabaseCollection.Name)]
public class SignInRequiredTests(DatabaseFixture app)
{
    [Fact]
    public async Task Signed_out_gets_401_and_never_a_redirect()
    {
        using var client = app.CreateClient();

        var me = await client.Http.GetAsync("/api/me");
        var logout = await client.PostAsync("/api/auth/logout");

        Assert.Equal(HttpStatusCode.Unauthorized, me.StatusCode);
        Assert.Null(me.Headers.Location);
        Assert.Equal(HttpStatusCode.Unauthorized, logout.StatusCode);
        Assert.Null(logout.Headers.Location);
    }

    /// <summary>Add to this list only when docs/06 says an endpoint works signed out.</summary>
    [Fact]
    public void Only_these_endpoints_work_signed_out()
    {
        var actions = app.Factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(e => e.Metadata.GetMetadata<ControllerActionDescriptor>() is not null)
            .ToList();

        var open = actions
            .Where(e => e.Metadata.GetMetadata<IAllowAnonymous>() is not null)
            .Select(e => $"{e.Metadata.GetMetadata<HttpMethodMetadata>()!.HttpMethods.Single()} {e.RoutePattern.RawText}")
            .Order(StringComparer.Ordinal);

        Assert.Equal(
            [
                "GET api/auth/antiforgery",
                "GET api/health",
                "GET api/shared/{code}",
                "POST api/auth/login",
                "POST api/auth/register",
                "POST api/shared/{code}/guest-tests/{guestTestId}/check",
                "POST api/shared/{code}/guest-tests/{guestTestId}/submit",
                "POST api/shared/{code}/tests",
            ],
            open);
        Assert.All(actions, e => Assert.True(
            e.Metadata.GetMetadata<IAllowAnonymous>() is not null || e.Metadata.GetMetadata<IAuthorizeData>() is not null));
    }

    [Theory]
    [InlineData("/api/nope")]
    [InlineData("/api/auth/nope")]
    public async Task An_unknown_api_path_is_a_not_found_problem(string path)
    {
        using var client = app.CreateClient();

        var response = await client.Http.GetAsync(path);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("not_found", await ApiClient.CodeAsync(response));
    }
}
