using System.Security.Claims;

namespace SmartMock.Api.Auth;

public static class UserIdExtensions
{
    /// <summary>The signed-in user's id, from the login cookie. This is the only place the id comes from:
    /// never the route, the query string or the request body.</summary>
    public static Guid GetUserId(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id
            : throw new InvalidOperationException("There is no signed-in user.");
}
