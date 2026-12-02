using Microsoft.AspNetCore.Mvc.Core.Infrastructure;
using Microsoft.AspNetCore.Mvc.Filters;

namespace SmartMock.Api.Errors;

/// <summary>Turns a failed antiforgery check into the antiforgery_failed problem.</summary>
public sealed class AntiforgeryProblemFilter : IAlwaysRunResultFilter, IOrderedFilter
{
    // Ahead of [ApiController]'s own problem details filter, which is at -2000.
    public int Order => -2001;

    public void OnResultExecuting(ResultExecutingContext context)
    {
        if (context.Result is IAntiforgeryValidationFailedResult)
        {
            context.Result = ApiProblems.Result(context.HttpContext, StatusCodes.Status400BadRequest, ErrorCodes.AntiforgeryFailed);
        }
    }

    public void OnResultExecuted(ResultExecutedContext context)
    {
    }
}
