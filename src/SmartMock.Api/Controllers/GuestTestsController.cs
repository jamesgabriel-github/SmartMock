using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Errors;
using SmartMock.Api.Sharing;
using SmartMock.Api.TestTaking;

namespace SmartMock.Api.Controllers;

/// <summary>
/// A guest's running test (docs/06 sections 4.5 and 5.5). These work without signing in and reach only the one test
/// named, in memory, which must have been started with the code in the address. Nothing is read from or written to
/// the database except whether that code still works.
/// </summary>
[ApiController]
[Route("api/shared/{code}/guest-tests/{guestTestId}")]
public class GuestTestsController(
    GuestTestStore tests,
    SharedBankFinder finder,
    TimeProvider clock,
    IOptions<TestOptions> testOptions,
    IOptions<SharingOptions> sharing,
    SpellingSwaps swaps) : ControllerBase
{
    private TimeSpan Grace => TimeSpan.FromSeconds(testOptions.Value.TimerGraceSeconds);

    /// <summary>Practice: grades one answer. Asked about an answer already checked, it gives the same grade again,
    /// since a guest has no other way to get back a reply that was lost (Gab, 2026-12-03).</summary>
    [HttpPost("check")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.SharedAnswer)]
    [BodyLimit(16)]
    public async Task<ActionResult<CheckResponse>> Check(
        string code, string guestTestId, AnswerInput input, CancellationToken cancellationToken)
    {
        var (test, refusal) = await FindAsync(code, guestTestId, cancellationToken);
        if (test is null) return refusal!;

        lock (test.Gate)
        {
            if (test.Submitted) return Ended();

            var (answer, refused) = TestMarking.Check(test.Attempt, input, clock.GetUtcNow(), Grace, swaps);
            if (refused is { Code: ErrorCodes.AlreadyChecked })
            {
                answer = test.Attempt.Answers.Single(a => a.Position == input.Position);
            }
            else if (refused is not null)
            {
                return Refusals.Of(HttpContext, refused);
            }

            // The run as it stands now, which is what the screen's counter shows.
            return CheckResponse.From(answer!, AnswerRuns.Latest(test.Attempt.Answers));
        }
    }

    /// <summary>Grades what's left and gives the result, which is then forgotten with the test.</summary>
    [HttpPost("submit")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.SharedAnswer)]
    [BodyLimit(256)]
    public async Task<ActionResult<ResultResponse>> Submit(
        string code, string guestTestId, SubmitInput input, CancellationToken cancellationToken)
    {
        var (test, refusal) = await FindAsync(code, guestTestId, cancellationToken);
        if (test is null) return refusal!;

        lock (test.Gate)
        {
            if (test.Submitted) return Ended();

            TestMarking.Submit(test.Attempt, input, clock.GetUtcNow(), Grace, swaps);
            test.Submitted = true;
            tests.Remove(test);
            return ResultResponse.From(
                test.Attempt, id: null, bankId: null, isNewBest: false, testOptions.Value.PassMark);
        }
    }

    /// <summary>The open test, if its code still works, or the answer to give instead.</summary>
    private async Task<(GuestTest? Test, ObjectResult? Refusal)> FindAsync(
        string typed, string guestTestId, CancellationToken cancellationToken)
    {
        var caller = Caller.Of(HttpContext);

        if (ShareCode.Read(typed, sharing.Value) is { } code && tests.Find(guestTestId, code) is { } open)
        {
            // A test that's already open goes on during a block on trying codes. Its id is random, and the only
            // code looked up is the one it was started with, so nothing can be guessed here.
            if (await finder.StillOpensAsync(code, open.BankId, caller, cancellationToken)) return (open, null);

            // Sharing is off, or the code was replaced or has ended, and so has the test.
            tests.Remove(open);
            return (null, Refusals.DeadCode(HttpContext));
        }

        // Nothing open under that id and code, so this is a try at a code like any other.
        var found = await finder.FindAsync(typed, caller, cancellationToken);
        if (found.BlockedFor is { } wait) return (null, Refusals.CodesBlocked(HttpContext, wait));
        return (null, found.Bank is null ? Refusals.DeadCode(HttpContext) : Ended());
    }

    private ObjectResult Ended() =>
        ApiProblems.Result(HttpContext, StatusCodes.Status404NotFound, ErrorCodes.GuestTestNotFound);
}
