using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Questions;
using SmartMock.Api.Sharing;

namespace SmartMock.Api.Controllers;

/// <summary>Banks (docs/06 section 5.2). Every query starts from OwnedBy, so another user's bank is a 404.</summary>
[ApiController]
[Route("api/banks")]
public class BanksController(AppDbContext db, TimeProvider clock, IOptions<AppOptions> app) : ControllerBase
{
    [HttpGet]
    public async Task<IReadOnlyList<BankSummaryResponse>> List() =>
        await SummariesAsync(db.Banks.OwnedBy(User.GetUserId()));

    [HttpPost]
    public async Task<ActionResult<BankSummaryResponse>> Create(BankNameRequest request)
    {
        var name = InputText.Clean(request.Name);
        if (NameError(name) is { } problem) return problem;

        var userId = User.GetUserId();
        var now = clock.GetUtcNow();
        var bank = new Bank
        {
            UserId = userId,
            Name = name,
            Hue = (short)(await db.Banks.OwnedBy(userId).CountAsync() % Bank.HueCount),
            CreatedAt = now,
            UpdatedAt = now,
        };
        db.Banks.Add(bank);
        await db.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, (await SummaryAsync(bank.Id))!);
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<BankDetailResponse>> Get(long id)
    {
        var bank = await SummaryAsync(id);
        var row = await db.Banks.OwnedBy(User.GetUserId()).AsNoTracking().SingleOrDefaultAsync(b => b.Id == id);
        if (bank is null || row is null) return ApiProblems.NotFound(HttpContext);

        var share = ShareView.Of(row, clock.GetUtcNow(), app.Value.PublicBaseUrl);
        return new BankDetailResponse(
            bank.Id, bank.Name, bank.Hue, bank.ReadyCount, bank.DraftCount, bank.BestPercent, share is not null,
            bank.CopiedFrom, bank.CreatedAt, share);
    }

    [HttpPatch("{id:long}")]
    public async Task<ActionResult<BankSummaryResponse>> Rename(long id, BankNameRequest request)
    {
        var bank = await db.Banks.OwnedBy(User.GetUserId()).SingleOrDefaultAsync(b => b.Id == id);
        if (bank is null) return ApiProblems.NotFound(HttpContext);

        var name = InputText.Clean(request.Name);
        if (NameError(name) is { } problem) return problem;

        bank.Name = name;
        bank.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync();

        return (await SummaryAsync(id))!;
    }

    /// <summary>The database deletes the bank's questions with it.</summary>
    [HttpDelete("{id:long}")]
    public async Task<IActionResult> Delete(long id)
    {
        var deleted = await db.Banks.OwnedBy(User.GetUserId()).Where(b => b.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? ApiProblems.NotFound(HttpContext) : NoContent();
    }

    private ObjectResult? NameError(string name)
    {
        var code = name.Length == 0 ? ErrorCodes.BankNameRequired
            : name.Length > Bank.NameMaxLength ? ErrorCodes.BankNameTooLong
            : null;
        return code is null
            ? null
            : ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]> { ["name"] = [code] });
    }

    private async Task<BankSummaryResponse?> SummaryAsync(long id) =>
        (await SummariesAsync(db.Banks.OwnedBy(User.GetUserId()).Where(b => b.Id == id))).SingleOrDefault();

    /// <summary>Newest first.</summary>
    private async Task<List<BankSummaryResponse>> SummariesAsync(IQueryable<Bank> banks)
    {
        var finished = db.Attempts.OwnedBy(User.GetUserId()).Where(a => a.FinishedAt != null);
        var rows = await banks
            .OrderByDescending(b => b.CreatedAt)
            .ThenByDescending(b => b.Id)
            .Select(b => new
            {
                b.Id,
                b.Name,
                b.Hue,
                Ready = b.Questions.Count(q => q.Status == QuestionStatus.Ready),
                Drafts = b.Questions.Count(q => q.Status == QuestionStatus.Draft),
                b.CopiedFromOwnerName,
                b.CreatedAt,
                b.ShareCode,
                b.ShareExpiresAt,
                Best = finished.Where(a => a.BankId == b.Id).Max(a => a.Percent),
            })
            .ToListAsync();

        var now = clock.GetUtcNow();
        return rows.Select(b => new BankSummaryResponse(
            b.Id, b.Name, b.Hue, b.Ready, b.Drafts, b.Best, b.ShareCode is not null && b.ShareExpiresAt > now,
            b.CopiedFromOwnerName is null ? null : new CopiedFromResponse(b.CopiedFromOwnerName),
            b.CreatedAt.UtcDateTime)).ToList();
    }
}
