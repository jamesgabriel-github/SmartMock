using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace SmartMock.Api.Errors;

/// <summary>Keeps a request body small, for calls anyone can make whose contents stay in the server's memory. A
/// body that announces more than the limit is turned down before it's read, and the server stops reading one that
/// doesn't announce its size, which it reports by throwing while the body is read. Either way the answer is the one
/// for any body that can't be read.</summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class BodyLimitAttribute(int kilobytes) : Attribute, IResourceFilter, IExceptionFilter
{
    private long Ceiling => kilobytes * 1024L;

    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        var http = context.HttpContext;
        if (http.Request.ContentLength > Ceiling)
        {
            context.Result = Unreadable(http);
        }
        else if (http.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } size)
        {
            size.MaxRequestBodySize = Ceiling;
        }
    }

    public void OnResourceExecuted(ResourceExecutedContext context)
    {
    }

    public void OnException(ExceptionContext context)
    {
        if (context.Exception is not BadHttpRequestException { StatusCode: StatusCodes.Status413PayloadTooLarge }) return;

        context.Result = Unreadable(context.HttpContext);
        context.ExceptionHandled = true;
    }

    private static ObjectResult Unreadable(HttpContext http) =>
        ApiProblems.ValidationFailed(http, new Dictionary<string, string[]>());
}
