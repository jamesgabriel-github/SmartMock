using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using SmartMock.Api.Errors;
using SmartMock.Api.TestTaking;

namespace SmartMock.Api.Controllers;

/// <summary>The refusals more than one controller gives.</summary>
internal static class Refusals
{
    /// <summary>429 share_tries_used, saying how long the block on trying codes has left.</summary>
    public static ObjectResult CodesBlocked(HttpContext context, TimeSpan wait)
    {
        context.Response.Headers.RetryAfter =
            ((int)Math.Ceiling(wait.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
        return ApiProblems.Result(context, StatusCodes.Status429TooManyRequests, ErrorCodes.ShareTriesUsed);
    }

    /// <summary>404 share_not_found: an unknown, turned-off, replaced or ended code.</summary>
    public static ObjectResult DeadCode(HttpContext context) =>
        ApiProblems.Result(context, StatusCodes.Status404NotFound, ErrorCodes.ShareNotFound);

    /// <summary>Why an answer can't be checked: a field that's wrong, or a test in the wrong state.</summary>
    public static ObjectResult Of(HttpContext context, CheckRefusal refusal) =>
        refusal.Field is { } field
            ? ApiProblems.ValidationFailed(context, new Dictionary<string, string[]> { [field] = [refusal.Code] })
            : ApiProblems.Result(context, StatusCodes.Status409Conflict, refusal.Code);
}
