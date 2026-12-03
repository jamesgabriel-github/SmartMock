using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc.Filters;

namespace SmartMock.Api.Errors;

/// <summary>Keeps a request body small, for calls anyone can make whose contents stay in the server's memory. A
/// body that announces more than the limit is turned down before it's read, and the server stops reading one that
/// doesn't announce its size. The answer is the one for any body that can't be read.</summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class BodyLimitAttribute(int kilobytes) : Attribute, IResourceFilter
{
    private long Ceiling => kilobytes * 1024L;

    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        var http = context.HttpContext;
        if (http.Request.ContentLength > Ceiling)
        {
            context.Result = ApiProblems.ValidationFailed(http, new Dictionary<string, string[]>());
        }
        else if (http.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } size)
        {
            size.MaxRequestBodySize = Ceiling;
        }
    }

    public void OnResourceExecuted(ResourceExecutedContext context)
    {
    }
}
