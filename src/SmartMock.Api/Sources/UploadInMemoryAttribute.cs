using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;

namespace SmartMock.Api.Sources;

/// <summary>
/// Keeps an uploaded form in memory, for a file that must never be written to disk. ASP.NET would otherwise put a
/// file over 64 KB in a temporary file. Use it beside <see cref="UploadLimitAttribute"/>.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class UploadInMemoryAttribute : Attribute, IAuthorizationFilter, IOrderedFilter
{
    /// <summary>Before the antiforgery check (1000), which reads the form itself when the header is missing.</summary>
    public int Order => 0;

    public void OnAuthorization(AuthorizationFilterContext context)
    {
        var http = context.HttpContext;
        if (!http.Request.HasFormContentType) return;

        var most = http.RequestServices.GetRequiredService<IOptions<UploadsOptions>>().Value.MaxBytes
            + UploadLimitAttribute.FormOverhead;
        if (http.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } size)
        {
            size.MaxRequestBodySize = most;
        }

        // A file never reaches the size at which it would be moved to disk.
        http.Features.Set<IFormFeature>(new FormFeature(http.Request, new FormOptions
        {
            MemoryBufferThreshold = checked((int)most),
            MultipartBodyLengthLimit = most,
        }));
    }
}
