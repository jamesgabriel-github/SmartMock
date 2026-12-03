using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Progress;

namespace SmartMock.Api.Controllers;

/// <summary>Your progress, for Home (docs/06 section 4.3). Both queries start from OwnedBy, so only your own
/// tests are ever counted.</summary>
[ApiController]
[Route("api/me/progress")]
public class ProgressController(AppDbContext db, AppCalendar calendar) : ControllerBase
{
    /// <summary>How many of the latest tests the average covers.</summary>
    private const int AveragedTests = 5;

    [HttpGet]
    public async Task<ActionResult<ProgressResponse>> Get(CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var finished = db.Attempts.OwnedBy(userId).Where(a => a.FinishedAt != null);

        // Two columns of every finished test: a streak can reach all the way back.
        var all = await finished
            .Select(a => new { a.FinishedAt, a.QuestionCount })
            .ToListAsync(cancellationToken);
        var recent = await finished
            .OrderByDescending(a => a.FinishedAt)
            .ThenByDescending(a => a.Id)
            .Take(AveragedTests)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        LastAttemptResponse? last = null;
        if (recent.FirstOrDefault() is { } latest)
        {
            var ownBank = latest.BankId is { } bankId
                && await db.Banks.OwnedBy(userId).AnyAsync(b => b.Id == bankId, cancellationToken);
            last = new LastAttemptResponse(
                latest.Id,
                ownBank ? latest.BankId : null,
                latest.BankName,
                latest.Hue,
                latest.FinishedAt!.Value.UtcDateTime,
                latest.Percent ?? 0);
        }

        return ProgressBuilder.Build(
            calendar.Today(),
            all.Select(a => new StudyDay(calendar.DayOf(a.FinishedAt!.Value), a.QuestionCount)).ToList(),
            recent.Select(a => a.Percent ?? 0).ToList(),
            last);
    }
}
