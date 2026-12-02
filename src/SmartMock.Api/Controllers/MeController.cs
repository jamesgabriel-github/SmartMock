using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;

namespace SmartMock.Api.Controllers;

[ApiController]
[Route("api/me")]
public class MeController(UserManager<AppUser> users, SignInManager<AppUser> signIn, AppCalendar calendar)
    : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<MeResponse>> Get()
    {
        var user = await users.FindByIdAsync(User.GetUserId().ToString());
        if (user is null)
        {
            // The cookie outlived its account.
            await signIn.SignOutAsync();
            return Unauthorized();
        }

        return MeResponse.From(user, calendar.Today());
    }
}
