using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Questions;
using SmartMock.Api.Sources;
using SmartMock.Api.Sources.Reading;
using SmartMock.Generation.Import;

namespace SmartMock.Api.Controllers;

/// <summary>
/// Importing a test paper (docs/06 section 5.3a). Both calls run in the request: there's no job. An import's
/// status and drafts are served by <see cref="SourcesController"/>. Logs carry a source's id and a hash of its
/// text, never the text.
/// </summary>
[ApiController]
[Route("api")]
public class ImportsController(
    AppDbContext db,
    TestPaperParser parser,
    IOptions<UploadsOptions> uploadRules,
    IOptions<GenerationOptions> generation,
    IOptions<ImportOptions> imports,
    TimeProvider clock,
    ILogger<ImportsController> logger) : ControllerBase
{
    /// <summary>A file's text, for the box. The file is read in memory, and nothing is kept.</summary>
    [HttpPost("imports/file-text")]
    [Consumes("multipart/form-data")]
    [EnableRateLimiting(RateLimitPolicies.ImportFile)]
    [UploadInMemory]
    [UploadLimit]
    public async Task<IActionResult> FileText(IFormFile? file, CancellationToken cancellationToken)
    {
        var (upload, error) = await UploadedFile.ReadAsync(file, uploadRules.Value, cancellationToken);
        if (upload is null) return Invalid("file", error!);

        try
        {
            var (text, truncated) = BoxFile.Read(
                upload.Kind, upload.Content, generation.Value.MaxTextChars, cancellationToken);
            return Ok(new FileTextResponse(text, truncated, upload.Name));
        }
        catch (SourceException refused)
        {
            logger.LogInformation(
                refused.InnerException, "A file for the import box was refused with {ErrorCode}.", refused.Code);
            return ApiProblems.Result(HttpContext, StatusCodes.Status422UnprocessableEntity, refused.Code);
        }
    }

    /// <summary>Finds the questions in the box's text, and keeps the result for the drafts to be picked from.</summary>
    [HttpPost("banks/{bankId:long}/imports")]
    [EnableRateLimiting(RateLimitPolicies.Import)]
    public async Task<IActionResult> Create(long bankId, ImportInput input, CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        if (!await db.Banks.OwnsAsync(userId, bankId, cancellationToken)) return ApiProblems.NotFound(HttpContext);

        SourceKind? from = InputText.Clean(input.From) switch
        {
            "typed" => SourceKind.Text,
            "file" => SourceKind.File,
            "photos" => SourceKind.Photos,
            _ => null,
        };
        var label = from == SourceKind.Text ? Source.TypedTextLabel : Shorten(InputText.Clean(input.Label));
        if (from is not { } kind || label.Length == 0)
        {
            return ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]>());
        }

        var text = InputText.Clean(input.Text);
        if (text.Length > generation.Value.MaxTextChars) return Invalid("text", ErrorCodes.TextTooLong);
        if (!SourceText.HasEnoughWords(text)) return Invalid("text", ErrorCodes.TextTooShort);

        var result = parser.Parse(text, kind == SourceKind.Photos, imports.Value.MaxQuestions);
        if (result.Questions.Count == 0)
        {
            return ApiProblems.Result(HttpContext, StatusCodes.Status422UnprocessableEntity, ErrorCodes.NoQuestionsFound);
        }

        var now = clock.GetUtcNow();
        var source = new Source
        {
            BankId = bankId,
            UserId = userId,
            Purpose = SourcePurpose.Import,
            Kind = kind,
            Label = label,
            FileName = kind == SourceKind.File ? label : null,
            ExtractedText = text,
            TextHash = SourceText.Hash(text),
            Status = SourceState.Done,
            Result = StoredImport.Write(result),
            CreatedAt = now,
            FinishedAt = now,
        };
        db.Sources.Add(source);
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Source {SourceId} is an import with {Questions} questions and {Skipped} skipped items. Text hash {TextHash}.",
            source.Id, result.Questions.Count, result.Skipped.Count, source.TextHash);

        return StatusCode(
            StatusCodes.Status201Created, new ImportCreatedResponse(source.Id, StoredImport.Read(source.Result)));
    }

    private static string Shorten(string label)
    {
        if (label.Length <= Source.FileNameMaxLength) return label;

        // Not between the two halves of a character.
        var end = Source.FileNameMaxLength;
        return label[..(char.IsHighSurrogate(label[end - 1]) ? end - 1 : end)];
    }

    private ObjectResult Invalid(string field, string code) =>
        ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]> { [field] = [code] });
}
