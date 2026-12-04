using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;

namespace SmartMock.Api.Controllers;

[ApiController]
[Route("api/me")]
public class MeController(
    UserManager<AppUser> users,
    SignInManager<AppUser> signIn,
    AppCalendar calendar,
    IOptions<ImportOptions> imports) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<MeResponse>> Get()
    {
        var user = await CurrentUserAsync();
        if (user is null) return Unauthorized();

        return MeResponse.From(user, calendar.Today(), imports.Value);
    }

    [HttpGet("preferences")]
    public async Task<ActionResult<PreferencesResponse>> GetPreferences()
    {
        var user = await CurrentUserAsync();
        if (user is null) return Unauthorized();

        return new PreferencesResponse(user.Language);
    }

    [HttpPut("preferences")]
    public async Task<ActionResult<PreferencesResponse>> PutPreferences(PreferencesRequest request)
    {
        var language = request.Language?.Trim() ?? "";
        if (!AppUser.Languages.Contains(language))
        {
            return ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]>
            {
                ["language"] = [ErrorCodes.LanguageInvalid],
            });
        }

        var user = await CurrentUserAsync();
        if (user is null) return Unauthorized();

        user.Language = language;
        var result = await users.UpdateAsync(user);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(
                $"Identity refused a preference change: {string.Join(", ", result.Errors.Select(e => e.Code))}");
        }

        return new PreferencesResponse(user.Language);
    }

    /// <summary>The account named by the login cookie. A cookie that outlived its account is signed out.</summary>
    private async Task<AppUser?> CurrentUserAsync()
    {
        var user = await users.FindByIdAsync(User.GetUserId().ToString());
        if (user is null) await signIn.SignOutAsync();
        return user;
    }
}
