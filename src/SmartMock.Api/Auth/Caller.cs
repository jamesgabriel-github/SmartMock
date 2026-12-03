namespace SmartMock.Api.Auth;

/// <summary>Who is calling, for the rate limits and the wrong-code limit: the account when signed in, otherwise
/// the IP address. Kept in memory only, and never logged.</summary>
public static class Caller
{
    public static string Of(HttpContext context) =>
        context.User.Identity?.IsAuthenticated == true
            ? $"user:{context.User.GetUserId()}"
            : $"ip:{context.Connection.RemoteIpAddress}";
}
