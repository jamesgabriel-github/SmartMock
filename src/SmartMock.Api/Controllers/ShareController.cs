using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Sharing;

namespace SmartMock.Api.Controllers;

/// <summary>Turning sharing on and off for your own bank (docs/06 sections 4.4 and 5.5). Every query starts from
/// OwnedBy, so another user's bank is a 404.</summary>
[ApiController]
[Route("api/banks/{id:long}/share")]
public class ShareController(
    AppDbContext db,
    TimeProvider clock,
    IShareCodeMaker codes,
    IOptions<AppOptions> app,
    IOptions<SharingOptions> sharing) : ControllerBase
{
    /// <summary>How often a new code is tried again when it's taken, which is next to never.</summary>
    private const int Attempts = 5;

    /// <summary>Turns sharing on, or gives the code that's already working.</summary>
    [HttpPost]
    public async Task<ActionResult<ShareResponse>> TurnOn(long id, CancellationToken cancellationToken)
    {
        var bank = await FindAsync(id, cancellationToken);
        if (bank is null) return ApiProblems.NotFound(HttpContext);

        var now = clock.GetUtcNow();
        if (bank.IsShared(now)) return View(bank, now);

        if (!await db.Questions.OwnedBy(User.GetUserId())
            .AnyAsync(q => q.BankId == id && q.Status == QuestionStatus.Ready, cancellationToken))
        {
            return Conflicting(ErrorCodes.ShareNoReady);
        }

        bank.CopiesCount = 0;
        await SaveWithNewCodeAsync(bank, now, cancellationToken);
        return View(bank, now);
    }

    /// <summary>Makes a new code. The old one stops at once.</summary>
    [HttpPost("renew")]
    public async Task<ActionResult<ShareResponse>> Renew(long id, CancellationToken cancellationToken)
    {
        var bank = await FindAsync(id, cancellationToken);
        if (bank is null) return ApiProblems.NotFound(HttpContext);

        var now = clock.GetUtcNow();
        if (!bank.IsShared(now)) return Conflicting(ErrorCodes.ShareOff);

        await SaveWithNewCodeAsync(bank, now, cancellationToken);
        return View(bank, now);
    }

    /// <summary>Keep sharing: the same code, working for the full time again from now.</summary>
    [HttpPost("extend")]
    public async Task<ActionResult<ShareResponse>> Extend(long id, CancellationToken cancellationToken)
    {
        var bank = await FindAsync(id, cancellationToken);
        if (bank is null) return ApiProblems.NotFound(HttpContext);

        var now = clock.GetUtcNow();
        if (!bank.IsShared(now)) return Conflicting(ErrorCodes.ShareOff);

        bank.ShareExpiresAt = End(now);
        bank.UpdatedAt = now;
        await db.SaveChangesAsync(cancellationToken);
        return View(bank, now);
    }

    [HttpDelete]
    public async Task<IActionResult> TurnOff(long id, CancellationToken cancellationToken)
    {
        var bank = await FindAsync(id, cancellationToken);
        if (bank is null) return ApiProblems.NotFound(HttpContext);

        bank.ShareCode = null;
        bank.ShareSince = null;
        bank.ShareExpiresAt = null;
        bank.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private Task<Bank?> FindAsync(long id, CancellationToken cancellationToken) =>
        db.Banks.OwnedBy(User.GetUserId()).SingleOrDefaultAsync(b => b.Id == id, cancellationToken);

    private async Task SaveWithNewCodeAsync(Bank bank, DateTimeOffset now, CancellationToken cancellationToken)
    {
        bank.ShareSince = now;
        bank.ShareExpiresAt = End(now);
        bank.UpdatedAt = now;

        for (var attempt = 1; ; attempt++)
        {
            bank.ShareCode = codes.New();
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return;
            }
            // Another bank holds this code: the unique index says so.
            catch (DbUpdateException error) when (attempt < Attempts
                && error.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            {
            }
        }
    }

    private DateTimeOffset End(DateTimeOffset now) => now.AddDays(sharing.Value.DaysOn);

    private ShareResponse View(Bank bank, DateTimeOffset now) => ShareView.Of(bank, now, app.Value.PublicBaseUrl)!;

    private ObjectResult Conflicting(string code) =>
        ApiProblems.Result(HttpContext, StatusCodes.Status409Conflict, code);
}
