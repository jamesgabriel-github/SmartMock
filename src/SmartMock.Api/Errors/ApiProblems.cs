using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Infrastructure;

namespace SmartMock.Api.Errors;

/// <summary>Every error is a problem details body with a code the React app turns into text (docs/06 section 8).
/// The server never sends display text of its own.</summary>
public static class ApiProblems
{
    public static ObjectResult Result(HttpContext context, int status, string code) =>
        Create(context, status, new Dictionary<string, object?> { ["code"] = code });

    /// <summary>404 not_found: also the answer for another user's row.</summary>
    public static ObjectResult NotFound(HttpContext context) =>
        Result(context, StatusCodes.Status404NotFound, ErrorCodes.NotFound);

    /// <summary>400 validation_failed, with a map of field name to codes.</summary>
    public static ObjectResult ValidationFailed(HttpContext context, IReadOnlyDictionary<string, string[]> errors) =>
        Create(context, StatusCodes.Status400BadRequest, new Dictionary<string, object?>
        {
            ["code"] = ErrorCodes.ValidationFailed,
            ["errors"] = errors,
        });

    /// <summary>Gives errors the framework raises by itself a code too. A plain 401 or 403 has none in docs/06.</summary>
    public static void AddDefaultCode(ProblemDetailsContext context)
    {
        if (context.ProblemDetails.Extensions.ContainsKey("code")) return;

        var code = context.ProblemDetails.Status switch
        {
            StatusCodes.Status404NotFound => ErrorCodes.NotFound,
            StatusCodes.Status429TooManyRequests => ErrorCodes.RateLimited,
            StatusCodes.Status500InternalServerError => ErrorCodes.ServerError,
            _ => null,
        };
        if (code is not null) context.ProblemDetails.Extensions["code"] = code;
    }

    private static ObjectResult Create(HttpContext context, int status, Dictionary<string, object?> extensions)
    {
        var factory = context.RequestServices.GetRequiredService<ProblemDetailsFactory>();
        var problem = factory.CreateProblemDetails(context, status);
        foreach (var (key, value) in extensions) problem.Extensions[key] = value;

        return new ObjectResult(problem) { StatusCode = status, ContentTypes = { "application/problem+json" } };
    }
}
