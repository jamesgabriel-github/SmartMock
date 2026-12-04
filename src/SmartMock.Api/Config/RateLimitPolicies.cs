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
    public const string ImportFile = "import-file";
    public const string Import = "import";
    public const string SharedRead = "shared-read";
    public const string SharedStart = "shared-start";
    public const string SharedAnswer = "shared-answer";
    public const string Copy = "copy";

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
            limiter.AddPolicy(ImportFile, context => Window(context, limits => limits.ImportFile));
            limiter.AddPolicy(Import, context => Window(context, limits => limits.Import));
            limiter.AddPolicy(SharedRead, context => Window(context, limits => limits.SharedRead));
            limiter.AddPolicy(SharedStart, context => Window(context, limits => limits.SharedStart));
            limiter.AddPolicy(SharedAnswer, context => Window(context, limits => limits.SharedAnswer));
            limiter.AddPolicy(Copy, context => Window(context, limits => limits.Copy));
        });
    }

    private static RateLimitPartition<string> Window(
        HttpContext context, Func<RateLimitOptions, RateLimitOptions.FixedWindow> pick)
    {
        var caller = Caller.Of(context);
        var window = pick(context.RequestServices.GetRequiredService<IOptions<RateLimitOptions>>().Value);

        return RateLimitPartition.GetFixedWindowLimiter(caller, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = window.Permits,
            Window = TimeSpan.FromMinutes(window.WindowMinutes),
            QueueLimit = 0,
        });
    }
}
