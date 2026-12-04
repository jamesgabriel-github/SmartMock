using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;

namespace SmartMock.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(
    UserManager<AppUser> users,
    SignInManager<AppUser> signIn,
    AppCalendar calendar,
    IOptions<AppOptions> app,
    IOptions<ImportOptions> imports,
    TimeProvider clock) : ControllerBase
{
    /// <summary>The readable cookie whose value React sends back in the X-XSRF-TOKEN header.</summary>
    public const string TokenCookie = "XSRF-TOKEN";

    [AllowAnonymous]
    [HttpGet("antiforgery")]
    public IActionResult Antiforgery(
        [FromServices] IAntiforgery antiforgery,
        [FromServices] IWebHostEnvironment environment)
    {
        var tokens = antiforgery.GetAndStoreTokens(HttpContext);
        Response.Cookies.Append(TokenCookie, tokens.RequestToken!, new CookieOptions
        {
            HttpOnly = false, // the React app has to read it
            SameSite = SameSiteMode.Lax,
            Secure = !environment.IsDevelopment() || Request.IsHttps,
        });
        return NoContent();
    }

    [AllowAnonymous]
    [HttpPost("register")]
    public async Task<ActionResult<MeResponse>> Register(RegisterRequest request)
    {
        var today = calendar.Today();
        var (registration, errors) = RegistrationValidator.Check(request, today, app.Value.MinAge);
        if (registration is null) return ApiProblems.ValidationFailed(HttpContext, errors);

        if (await users.FindByEmailAsync(registration.Email) is not null) return EmailTaken();

        var user = new AppUser
        {
            UserName = registration.Email,
            Email = registration.Email,
            DisplayName = registration.DisplayName,
            Birthdate = registration.Birthdate,
            CreatedAt = clock.GetUtcNow(),
        };

        try
        {
            var result = await users.CreateAsync(user, registration.Password);
            if (!result.Succeeded)
            {
                if (result.Errors.Any(e => e.Code is nameof(IdentityErrorDescriber.DuplicateEmail)
                    or nameof(IdentityErrorDescriber.DuplicateUserName)))
                {
                    return EmailTaken();
                }

                throw new InvalidOperationException(
                    $"Identity refused a new account: {string.Join(", ", result.Errors.Select(e => e.Code))}");
            }
        }
        catch (DbUpdateException exception)
            when (exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // Two sign-ups with the same email at the same moment.
            return EmailTaken();
        }

        await signIn.SignInAsync(user, isPersistent: false);
        return StatusCode(StatusCodes.Status201Created, MeResponse.From(user, today, imports.Value));
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<MeResponse>> Login(LoginRequest request)
    {
        var email = request.Email?.Trim() ?? "";
        var password = request.Password ?? "";

        var user = email.Length > 0 ? await users.FindByEmailAsync(email) : null;
        if (user is null) return LoginFailed();

        var result = await signIn.PasswordSignInAsync(user, password, request.KeepLoggedIn, lockoutOnFailure: true);
        if (result.IsLockedOut) return ApiProblems.Result(HttpContext, StatusCodes.Status423Locked, ErrorCodes.LockedOut);
        if (!result.Succeeded) return LoginFailed();

        return MeResponse.From(user, calendar.Today(), imports.Value);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await signIn.SignOutAsync();
        return NoContent();
    }

    private ObjectResult EmailTaken() =>
        ApiProblems.Result(HttpContext, StatusCodes.Status409Conflict, ErrorCodes.EmailTaken);

    private ObjectResult LoginFailed() =>
        ApiProblems.Result(HttpContext, StatusCodes.Status401Unauthorized, ErrorCodes.LoginFailed);
}
