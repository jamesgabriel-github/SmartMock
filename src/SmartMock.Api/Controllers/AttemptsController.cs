using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Auth;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.TestTaking;

namespace SmartMock.Api.Controllers;

/// <summary>Tests and results (docs/06 section 5.4). Every query starts from OwnedBy, so another user's bank or
/// attempt is a 404.</summary>
[ApiController]
[Route("api/attempts")]
public class AttemptsController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    /// <summary>Starts a test from one of your banks.</summary>
    [HttpPost]
    public async Task<ActionResult<TestResponse>> Start(AttemptInput input, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var bank = await db.Banks.OwnedBy(userId)
            .AsNoTracking()
            .SingleOrDefaultAsync(b => b.Id == input.BankId, cancellationToken);
        if (bank is null) return ApiProblems.NotFound(HttpContext);

        var ready = await db.Questions.OwnedBy(userId)
            .AsNoTracking()
            .Where(q => q.BankId == bank.Id && q.Status == QuestionStatus.Ready)
            .ToListAsync(cancellationToken);
        if (ready.Count == 0)
        {
            return ApiProblems.Result(HttpContext, StatusCodes.Status409Conflict, ErrorCodes.NoReadyQuestions);
        }

        var (settings, errors) = TestSettings.Read(input, ready.Count);
        if (settings is null) return ApiProblems.ValidationFailed(HttpContext, errors);

        var now = clock.GetUtcNow();
        var attempt = new Attempt
        {
            UserId = userId,
            BankId = bank.Id,
            BankName = bank.Name,
            Hue = bank.Hue,
            Style = settings.Style,
            Mode = settings.Mode,
            Delivery = settings.Delivery,
            QuestionCount = settings.Count,
            Shuffle = settings.Shuffle,
            TimerMinutes = settings.TimerMinutes,
            StartedAt = now,
            DeadlineAt = settings.TimerMinutes is { } minutes ? now.AddMinutes(minutes) : null,
            Answers = TestBuilder.Build(ready, settings, Random.Shared),
        };

        // One save, so the test and its copies are written in one transaction.
        db.Attempts.Add(attempt);
        await db.SaveChangesAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, TestResponse.From(attempt, now));
    }
}
