using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.TestTaking;

namespace SmartMock.Api.Controllers;

/// <summary>Tests and results (docs/06 section 5.4). Every query starts from OwnedBy, so another user's bank or
/// attempt is a 404.</summary>
[ApiController]
[Route("api/attempts")]
public class AttemptsController(AppDbContext db, TimeProvider clock, IOptions<TestOptions> options) : ControllerBase
{
    private const int PageSize = 20;
    private const int MaxPageSize = 50;

    private TimeSpan Grace => TimeSpan.FromSeconds(options.Value.TimerGraceSeconds);

    /// <summary>Your finished tests, the latest finished first.</summary>
    /// <param name="before">The last test of the page before this one, to carry on after it.</param>
    [HttpGet]
    public async Task<ActionResult<AttemptListResponse>> History(
        long? before, int? limit, CancellationToken cancellationToken)
    {
        var finished = db.Attempts.OwnedBy(User.GetUserId()).Where(a => a.FinishedAt != null);
        var older = finished;
        if (before is { } last)
        {
            var at = await finished.Where(a => a.Id == last)
                .Select(a => a.FinishedAt)
                .SingleOrDefaultAsync(cancellationToken);
            if (at is null) return ApiProblems.NotFound(HttpContext);

            // Two tests can finish at the same moment, so the id settles their order.
            older = finished.Where(a => a.FinishedAt < at || (a.FinishedAt == at && a.Id < last));
        }

        var size = Math.Clamp(limit ?? PageSize, 1, MaxPageSize);
        var attempts = await older
            .OrderByDescending(a => a.FinishedAt)
            .ThenByDescending(a => a.Id)
            // One more than asked for, to know whether there's another page.
            .Take(size + 1)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        var rows = attempts.Take(size)
            .Select(a => new AttemptRowResponse(
                a.Id,
                a.BankName,
                a.Hue,
                EnumText.Of(a.Mode),
                a.QuestionCount,
                a.Percent ?? 0,
                a.Percent >= options.Value.PassMark,
                a.FinishedAt!.Value.UtcDateTime))
            .ToList();
        return new AttemptListResponse(rows, attempts.Count > size ? rows[^1].Id : null);
    }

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

        return StatusCode(StatusCodes.Status201Created, TestResponse.From(attempt, bank.Id, now));
    }

    /// <summary>An unfinished test, so a refresh can carry on.</summary>
    [HttpGet("{id:long}/test")]
    public async Task<ActionResult<TestResponse>> Unfinished(long id, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var attempt = await db.Attempts.OwnedBy(userId)
            .AsNoTracking()
            .Include(a => a.Answers)
            .SingleOrDefaultAsync(a => a.Id == id, cancellationToken);
        if (attempt is null) return ApiProblems.NotFound(HttpContext);
        if (attempt.FinishedAt is not null) return Conflicting(ErrorCodes.AlreadyFinished);

        return TestResponse.From(attempt, await OwnBankIdAsync(attempt, cancellationToken), clock.GetUtcNow());
    }

    /// <summary>The result of a finished test.</summary>
    [HttpGet("{id:long}")]
    public async Task<ActionResult<ResultResponse>> Result(long id, CancellationToken cancellationToken)
    {
        var attempt = await db.Attempts.OwnedBy(User.GetUserId())
            .AsNoTracking()
            .Include(a => a.Answers)
            .SingleOrDefaultAsync(a => a.Id == id, cancellationToken);
        if (attempt is null) return ApiProblems.NotFound(HttpContext);
        if (attempt.FinishedAt is null) return Conflicting(ErrorCodes.NotFinished);

        return await ResultAsync(attempt, cancellationToken);
    }

    /// <summary>Practice: grades one answer.</summary>
    [HttpPost("{id:long}/check")]
    public async Task<ActionResult<CheckResponse>> Check(long id, AnswerInput input, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        if (!await LockUnfinishedAsync(id, cancellationToken)) return await NotRunningAsync(id, cancellationToken);

        var attempt = await LoadAsync(id, cancellationToken);
        var (answer, refusal) = TestMarking.Check(attempt, input, clock.GetUtcNow(), Grace);
        if (refusal is { Field: { } field })
        {
            return ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]> { [field] = [refusal.Code] });
        }

        if (refusal is not null) return Conflicting(refusal.Code);

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        // The answer just checked is the latest one.
        return CheckResponse.From(answer!, AnswerRuns.Latest(attempt.Answers));
    }

    /// <summary>Grades what's left and finishes the test.</summary>
    [HttpPost("{id:long}/submit")]
    public async Task<ActionResult<ResultResponse>> Submit(long id, SubmitInput input, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        if (!await LockUnfinishedAsync(id, cancellationToken)) return await NotRunningAsync(id, cancellationToken);

        var attempt = await LoadAsync(id, cancellationToken);
        TestMarking.Submit(attempt, input, clock.GetUtcNow(), Grace);

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return await ResultAsync(attempt, cancellationToken);
    }

    /// <summary>Leave: deletes an unfinished test. A finished one is history, and stays.</summary>
    [HttpDelete("{id:long}")]
    public async Task<ActionResult> Leave(long id, CancellationToken cancellationToken)
    {
        // The database deletes the answers with it.
        var deleted = await db.Attempts.OwnedBy(User.GetUserId())
            .Where(a => a.Id == id && a.FinishedAt == null)
            .ExecuteDeleteAsync(cancellationToken);
        return deleted == 1 ? NoContent() : await NotRunningAsync(id, cancellationToken);
    }

    /// <param name="attempt">A finished test of yours with its answers loaded.</param>
    private async Task<ResultResponse> ResultAsync(Attempt attempt, CancellationToken cancellationToken) =>
        ResultResponse.From(
            attempt,
            attempt.Id,
            await OwnBankIdAsync(attempt, cancellationToken),
            await IsNewBestAsync(attempt, cancellationToken),
            options.Value.PassMark);

    /// <summary>The test's bank, or null if it's gone or isn't yours.</summary>
    private async Task<long?> OwnBankIdAsync(Attempt attempt, CancellationToken cancellationToken) =>
        attempt.BankId is { } bankId
        && await db.Banks.OwnedBy(User.GetUserId()).AnyAsync(b => b.Id == bankId, cancellationToken)
            ? bankId
            : null;

    /// <summary>Whether this beat every test you finished before it from the same bank, with at least one to
    /// beat.</summary>
    private async Task<bool> IsNewBestAsync(Attempt attempt, CancellationToken cancellationToken)
    {
        if (attempt.BankId is not { } bankId) return false;

        var best = await db.Attempts.OwnedBy(User.GetUserId())
            .Where(a => a.BankId == bankId && a.Id != attempt.Id && a.FinishedAt < attempt.FinishedAt)
            .MaxAsync(a => a.Percent, cancellationToken);
        return best is not null && attempt.Percent > best;
    }

    /// <summary>Locks the row of your unfinished test until the transaction ends, so a double tap, or the timer
    /// firing during a submit, waits for the first call and then sees what it did. False if there's no such
    /// test.</summary>
    private async Task<bool> LockUnfinishedAsync(long id, CancellationToken cancellationToken) =>
        await db.Attempts.OwnedBy(User.GetUserId())
            .Where(a => a.Id == id && a.FinishedAt == null)
            // Changes nothing; an update is how LINQ takes the lock.
            .ExecuteUpdateAsync(changes => changes.SetProperty(a => a.TimedOut, a => a.TimedOut), cancellationToken) == 1;

    private Task<Attempt> LoadAsync(long id, CancellationToken cancellationToken) =>
        db.Attempts.OwnedBy(User.GetUserId())
            .Include(a => a.Answers)
            .SingleAsync(a => a.Id == id, cancellationToken);

    /// <summary>Why there's no running test with this id: it's finished, or it isn't there for you.</summary>
    private async Task<ObjectResult> NotRunningAsync(long id, CancellationToken cancellationToken) =>
        await db.Attempts.OwnedBy(User.GetUserId()).AnyAsync(a => a.Id == id && a.FinishedAt != null, cancellationToken)
            ? Conflicting(ErrorCodes.AlreadyFinished)
            : ApiProblems.NotFound(HttpContext);

    private ObjectResult Conflicting(string code) =>
        ApiProblems.Result(HttpContext, StatusCodes.Status409Conflict, code);
}
