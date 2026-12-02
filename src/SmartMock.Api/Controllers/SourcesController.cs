using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Questions;
using SmartMock.Api.Sources;
using SmartMock.Api.Sources.Reading;
using SmartMock.Api.Sources.Web;

namespace SmartMock.Api.Controllers;

/// <summary>Generating drafts (docs/06 section 5.3). Every query starts from OwnedBy, so another user's bank
/// or source is a 404.</summary>
[ApiController]
[Route("api")]
public class SourcesController(
    AppDbContext db,
    AddressGuard guard,
    UploadStore uploads,
    IGenerationQueue queue,
    IOptions<UploadsOptions> uploadRules,
    IOptions<GenerationOptions> generation,
    TimeProvider clock) : ControllerBase
{
    private const int MinWords = 10;

    // Long enough to look a name up. A slower one is left to the job.
    private static readonly TimeSpan LookUpLimit = TimeSpan.FromSeconds(5);

    /// <summary>Starts a run from pasted text or a web page.</summary>
    [HttpPost("banks/{bankId:long}/sources")]
    [Consumes("application/json")]
    [EnableRateLimiting(RateLimitPolicies.Generate)]
    public async Task<IActionResult> Start(long bankId, SourceInput input, CancellationToken cancellationToken)
    {
        if (!await OwnsBankAsync(bankId, cancellationToken)) return ApiProblems.NotFound(HttpContext);

        return InputText.Clean(input.Kind) switch
        {
            "text" => await StartFromTextAsync(bankId, InputText.Clean(input.Text), cancellationToken),
            "url" => await StartFromUrlAsync(bankId, InputText.Clean(input.Url), cancellationToken),
            _ => ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]>()),
        };
    }

    /// <summary>Starts a run from an uploaded file.</summary>
    [HttpPost("banks/{bankId:long}/sources")]
    [Consumes("multipart/form-data")]
    [EnableRateLimiting(RateLimitPolicies.Generate)]
    [UploadLimit]
    public async Task<IActionResult> Upload(long bankId, IFormFile? file, CancellationToken cancellationToken)
    {
        if (!await OwnsBankAsync(bankId, cancellationToken)) return ApiProblems.NotFound(HttpContext);

        if (file is null) return Invalid("file", ErrorCodes.FileMissing);

        // Only the name's last part, and only for show: it's never used as a path.
        var name = InputText.Clean(Path.GetFileName(file.FileName));
        if (FileTypes.FromName(name) is not { } kind || !Allowed(name)) return Invalid("file", ErrorCodes.FileType);
        if (file.Length > uploadRules.Value.MaxBytes) return Invalid("file", ErrorCodes.FileTooLarge);

        var content = new byte[file.Length];
        await using (var stream = file.OpenReadStream())
        {
            await stream.ReadExactlyAsync(content, cancellationToken);
        }

        if (!FileTypes.Matches(kind, content)) return Invalid("file", ErrorCodes.FileType);

        name = Shorten(name);
        return await QueueAsync(
            new Source { BankId = bankId, Kind = SourceKind.File, Label = name, FileName = name },
            content,
            cancellationToken);
    }

    [HttpGet("sources/{id:long}")]
    public async Task<ActionResult<SourceStatusResponse>> Get(long id, CancellationToken cancellationToken)
    {
        var source = await db.Sources.OwnedBy(User.GetUserId())
            .AsNoTracking()
            .SingleOrDefaultAsync(s => s.Id == id, cancellationToken);

        return source is null ? ApiProblems.NotFound(HttpContext) : SourceStatusResponse.From(source);
    }

    /// <summary>Saves the ticked questions as drafts. It works once.</summary>
    [HttpPost("sources/{id:long}/drafts")]
    public async Task<IActionResult> SaveDrafts(long id, SaveDraftsRequest request, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var source = await db.Sources.OwnedBy(userId)
            .AsNoTracking()
            .SingleOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (source is null) return ApiProblems.NotFound(HttpContext);

        if (source.Status != SourceState.Done) return Conflicting(ErrorCodes.SourceNotDone);
        if (source.DraftsSavedAt is not null) return Conflicting(ErrorCodes.DraftsAlreadySaved);

        var questions = StoredResult.Questions(source.Result!);
        var picked = request.Indexes?.Distinct().Order().ToList() ?? [];
        if (picked.Count == 0 || picked[0] < 0 || picked[^1] >= questions.Count)
        {
            return Invalid("indexes", ErrorCodes.NoDraftsPicked);
        }

        var now = clock.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        // Claimed in one statement, so of two requests at once only one gets to save.
        var claimed = await db.Sources.OwnedBy(userId)
            .Where(s => s.Id == id && s.DraftsSavedAt == null)
            .ExecuteUpdateAsync(changes => changes.SetProperty(s => s.DraftsSavedAt, now), cancellationToken);
        if (claimed == 0) return Conflicting(ErrorCodes.DraftsAlreadySaved);

        // Added last first: lists show the newest first, so the first question ends up on top.
        picked.Reverse();
        db.Questions.AddRange(picked.Select(index => DraftQuestion.From(questions[index], source, now)));
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new DraftsSavedResponse(picked.Count));
    }

    private async Task<IActionResult> StartFromTextAsync(long bankId, string text, CancellationToken cancellationToken)
    {
        if (text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length < MinWords)
        {
            return Invalid("text", ErrorCodes.TextTooShort);
        }

        // Far more than the job will use isn't worth storing. Cleaning shrinks text, so keep well over the limit.
        var enough = generation.Value.MaxTextChars * 2;
        var source = new Source
        {
            BankId = bankId,
            Kind = SourceKind.Text,
            Label = Source.PastedTextLabel,
            ExtractedText = text.Length > enough ? text[..enough] : text,
            TextTruncated = text.Length > enough,
        };

        return await QueueAsync(source, null, cancellationToken);
    }

    private async Task<IActionResult> StartFromUrlAsync(long bankId, string typed, CancellationToken cancellationToken)
    {
        var (address, error) = WebAddress.Read(typed);
        if (address is null) return Invalid("url", error!);

        // An address that leads inside is refused now. One that can't be looked up is the job's to report.
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(LookUpLimit);
        try
        {
            await guard.ResolveAsync(address.IdnHost, limit.Token);
        }
        catch (SourceException refused) when (refused.Code == ErrorCodes.UrlPrivate)
        {
            return Invalid("url", refused.Code);
        }
        catch (SourceException)
        {
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
        }

        var source = new Source { BankId = bankId, Kind = SourceKind.Url, Label = address.Host, Url = address.AbsoluteUri };
        return await QueueAsync(source, null, cancellationToken);
    }

    private async Task<IActionResult> QueueAsync(Source source, byte[]? upload, CancellationToken cancellationToken)
    {
        source.UserId = User.GetUserId();
        source.Status = SourceState.Queued;
        source.CreatedAt = clock.GetUtcNow();
        db.Sources.Add(source);
        await db.SaveChangesAsync(cancellationToken);

        try
        {
            if (upload is not null) await uploads.SaveAsync(source.Id, upload, cancellationToken);
            queue.Enqueue(source.Id);
        }
        catch
        {
            // A source no job will ever pick up would leave the page waiting.
            uploads.Delete(source.Id);
            db.Sources.Remove(source);
            await db.SaveChangesAsync(CancellationToken.None);
            throw;
        }

        return StatusCode(StatusCodes.Status202Accepted, new SourceStartedResponse(source.Id));
    }

    private Task<bool> OwnsBankAsync(long bankId, CancellationToken cancellationToken) =>
        db.Banks.OwnedBy(User.GetUserId()).AnyAsync(b => b.Id == bankId, cancellationToken);

    private bool Allowed(string name) =>
        uploadRules.Value.Types.Contains(Path.GetExtension(name), StringComparer.OrdinalIgnoreCase);

    // Keeps the extension, which says how the file is read.
    private static string Shorten(string name)
    {
        if (name.Length <= Source.FileNameMaxLength) return name;

        var extension = Path.GetExtension(name);
        return name[..(Source.FileNameMaxLength - extension.Length)] + extension;
    }

    private ObjectResult Invalid(string field, string code) =>
        ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]> { [field] = [code] });

    private ObjectResult Conflicting(string code) =>
        ApiProblems.Result(HttpContext, StatusCodes.Status409Conflict, code);
}
