using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using SmartMock.Api.Auth;

namespace SmartMock.Api.Config;

/// <summary>The rate limits of docs/06 section 9, in fixed windows, counted by account when signed in and by
/// IP address otherwise. In memory only. A rejected call answers 429 rate_limited with Retry-After.</summary>
public static class RateLimitPolicies
{
    public const string Generate = "generate";

    public static IServiceCollection AddRateLimitPolicies(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<RateLimitOptions>(configuration.GetSection(RateLimitOptions.Section));

        return services.AddRateLimiter(limiter =>
        {
            // The status code pages middleware gives the empty answer its problem body and code.
            limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            limiter.OnRejected = (context, _) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var wait))
                {
                    context.HttpContext.Response.Headers.RetryAfter =
                        ((int)Math.Ceiling(wait.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
                }

                return ValueTask.CompletedTask;
            };
            limiter.AddPolicy(Generate, context => Window(context, limits => limits.Generate));
        });
    }

    private static RateLimitPartition<string> Window(
        HttpContext context, Func<RateLimitOptions, RateLimitOptions.FixedWindow> pick)
    {
        var caller = context.User.Identity?.IsAuthenticated == true
            ? $"user:{context.User.GetUserId()}"
            : $"ip:{context.Connection.RemoteIpAddress}";
        var window = pick(context.RequestServices.GetRequiredService<IOptions<RateLimitOptions>>().Value);

        return RateLimitPartition.GetFixedWindowLimiter(caller, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = window.Permits,
            Window = TimeSpan.FromMinutes(window.WindowMinutes),
            QueueLimit = 0,
        });
    }
}
