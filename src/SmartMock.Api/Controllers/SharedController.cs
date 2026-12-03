using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Sharing;
using SmartMock.Api.TestTaking;

namespace SmartMock.Api.Controllers;

/// <summary>
/// What a share code opens (docs/06 section 5.5). These check the code instead of the owner, and every one of
/// them finds the bank through <see cref="SharedBankFinder"/>, which holds the wrong-code limit. The preview and
/// starting a test also work signed out; saving a copy needs an account. A guest's running test is
/// <see cref="GuestTestsController"/>.
/// </summary>
[ApiController]
[Route("api/shared/{code}")]
public class SharedController(
    AppDbContext db,
    SharedBankFinder finder,
    GuestTestStore guestTests,
    TimeProvider clock) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.SharedRead)]
    public async Task<ActionResult<SharedPreviewResponse>> Preview(string code, CancellationToken cancellationToken)
    {
        var (bank, refusal) = await FindAsync(code, cancellationToken);
        if (bank is null) return refusal!;

        var userId = User.FindUserId();
        var questions = TestBuilder.InTextOrder(await ReadyAsync(bank.Id, cancellationToken))
            .Select((question, index) => SharedQuestionResponse.From(question, index + 1))
            .ToList();
        // A guest has no banks, so no copy.
        var myCopy = userId is { } user
            ? await db.Banks.OwnedBy(user)
                .Where(b => b.CopiedFromBankId == bank.Id)
                .OrderByDescending(b => b.CreatedAt)
                .ThenByDescending(b => b.Id)
                .Select(b => (long?)b.Id)
                .FirstOrDefaultAsync(cancellationToken)
            : null;

        int Count(QuestionFormat format) => questions.Count(q => q.Format == EnumText.Of(format));

        return new SharedPreviewResponse(
            bank.ShareCode!,
            bank.Name,
            await OwnerFirstNameAsync(bank, cancellationToken),
            bank.Hue,
            questions.Count,
            new SharedCountsResponse(
                Count(QuestionFormat.Objective), Count(QuestionFormat.Enumeration), Count(QuestionFormat.TrueFalse)),
            questions,
            bank.UserId == userId,
            myCopy);
    }

    /// <summary>Starts a test from the shared bank. For a signed-in user it's an ordinary test of their own,
    /// with its own copy of the questions, which stays theirs whatever happens to the sharing, and the answer is a
    /// <see cref="TestResponse"/>. For a guest it's kept in memory only, and the answer is a
    /// <see cref="GuestStartResponse"/>.</summary>
    [HttpPost("tests")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.SharedStart)]
    [BodyLimit(16)]
    public async Task<ActionResult> Start(
        string code, TestSettingsInput input, CancellationToken cancellationToken)
    {
        var (bank, refusal) = await FindAsync(code, cancellationToken);
        if (bank is null) return refusal!;

        var ready = await ReadyAsync(bank.Id, cancellationToken);
        if (ready.Count == 0) return Conflicting(ErrorCodes.NoReadyQuestions);

        var (settings, errors) = TestSettings.Read(input, ready.Count);
        if (settings is null) return ApiProblems.ValidationFailed(HttpContext, errors);

        var userId = User.FindUserId();
        if (userId is null && settings.Delivery == TestDelivery.Voice)
        {
            return ApiProblems.Result(HttpContext, StatusCodes.Status400BadRequest, ErrorCodes.VoiceNeedsAccount);
        }

        var now = clock.GetUtcNow();
        var attempt = TestBuilder.Start(bank, ready, settings, now, Random.Shared);
        attempt.ShareCode = bank.ShareCode;
        if (userId is not { } user) return StartAsGuest(attempt, now);

        attempt.UserId = user;
        db.Attempts.Add(attempt);
        await db.SaveChangesAsync(cancellationToken);

        // The bank is only somewhere to go back to for its owner.
        return StatusCode(
            StatusCodes.Status201Created,
            TestResponse.From(attempt, bank.UserId == user ? bank.Id : null, now));
    }

    private ObjectResult StartAsGuest(Attempt attempt, DateTimeOffset now)
    {
        if (guestTests.Add(attempt) is not { } test)
        {
            return ApiProblems.Result(HttpContext, StatusCodes.Status503ServiceUnavailable, ErrorCodes.GuestsBusy);
        }

        // No attempt id, as nothing is saved, and no bank of the guest's to go back to.
        var started = TestResponse.From(attempt, bankId: null, now) with { AttemptId = null };
        return StatusCode(StatusCodes.Status201Created, new GuestStartResponse(test.Id, started));
    }

    [HttpPost("copy")]
    [EnableRateLimiting(RateLimitPolicies.Copy)]
    public async Task<ActionResult<CopyResponse>> Copy(string code, CancellationToken cancellationToken)
    {
        var (bank, refusal) = await FindAsync(code, cancellationToken);
        if (bank is null) return refusal!;

        var userId = User.GetUserId();
        if (bank.UserId == userId) return Conflicting(ErrorCodes.CopyOwnBank);

        var ready = await ReadyAsync(bank.Id, cancellationToken);
        // Nothing to copy (Gab, 2026-12-03).
        if (ready.Count == 0) return Conflicting(ErrorCodes.NoReadyQuestions);

        var copy = BankCopier.Copy(
            bank,
            await OwnerFirstNameAsync(bank, cancellationToken),
            ready,
            userId,
            await db.Banks.OwnedBy(userId).CountAsync(cancellationToken),
            clock.GetUtcNow());

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        db.Banks.Add(copy);
        await db.SaveChangesAsync(cancellationToken);
        // Added in the database, so two people saving at once both count.
        await db.Banks.Where(b => b.Id == bank.Id)
            .ExecuteUpdateAsync(
                changes => changes.SetProperty(b => b.CopiesCount, b => b.CopiesCount + 1), cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new CopyResponse(copy.Id));
    }

    /// <summary>The bank the code opens, or the answer to give instead.</summary>
    private async Task<(Bank? Bank, ObjectResult? Refusal)> FindAsync(string code, CancellationToken cancellationToken)
    {
        var found = await finder.FindAsync(code, Caller.Of(HttpContext), cancellationToken);
        if (found.BlockedFor is { } wait) return (null, Refusals.CodesBlocked(HttpContext, wait));
        return found.Bank is null ? (null, Refusals.DeadCode(HttpContext)) : (found.Bank, null);
    }

    private Task<List<Question>> ReadyAsync(long bankId, CancellationToken cancellationToken) =>
        db.Questions
            .AsNoTracking()
            .Where(q => q.BankId == bankId && q.Status == QuestionStatus.Ready)
            .ToListAsync(cancellationToken);

    private async Task<string> OwnerFirstNameAsync(Bank bank, CancellationToken cancellationToken) =>
        AppUser.FirstNameOf(await db.Users
            .Where(u => u.Id == bank.UserId)
            .Select(u => u.DisplayName)
            .SingleAsync(cancellationToken));

    private ObjectResult Conflicting(string code) =>
        ApiProblems.Result(HttpContext, StatusCodes.Status409Conflict, code);
}
