using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Errors;

namespace SmartMock.Api.Sources;

/// <summary>Turns down an upload that's over the limit by the size it announces, before any of it is read, so
/// the answer says why. It also tells the server to stop reading at that size.</summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class UploadLimitAttribute : Attribute, IResourceFilter
{
    // The form wraps the file in a few headers and a boundary.
    internal const long FormOverhead = 64 * 1024;

    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        var http = context.HttpContext;
        var ceiling = http.RequestServices.GetRequiredService<IOptions<UploadsOptions>>().Value.MaxBytes + FormOverhead;

        if (http.Request.ContentLength > ceiling)
        {
            context.Result = ApiProblems.ValidationFailed(http, new Dictionary<string, string[]>
            {
                ["file"] = [ErrorCodes.FileTooLarge],
            });
        }
        else if (http.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } size)
        {
            size.MaxRequestBodySize = ceiling;
        }
    }

    public void OnResourceExecuted(ResourceExecutedContext context)
    {
    }
}
