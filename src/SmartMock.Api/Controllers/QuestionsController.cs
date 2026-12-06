using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Auth;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Questions;

namespace SmartMock.Api.Controllers;

/// <summary>Questions (docs/06 section 5.2). Every query starts from OwnedBy, so another user's bank or
/// question is a 404.</summary>
[ApiController]
[Route("api")]
public class QuestionsController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    [HttpGet("banks/{bankId:long}/questions")]
    public async Task<ActionResult<List<QuestionResponse>>> List(long bankId, [FromQuery] string? status)
    {
        if (!await db.Banks.OwnsAsync(User.GetUserId(), bankId)) return ApiProblems.NotFound(HttpContext);

        var questions = db.Questions.OwnedBy(User.GetUserId()).Where(q => q.BankId == bankId);
        if (status is not null)
        {
            if (EnumText.Parse<QuestionStatus>(status) is not { } wanted) return StatusInvalid();
            questions = questions.Where(q => q.Status == wanted);
        }

        var rows = await questions
            .AsNoTracking()
            .OrderByDescending(q => q.CreatedAt)
            .ThenByDescending(q => q.Id)
            .ToListAsync();
        var sources = await SourcesAsync(db.Sources.Where(s => s.BankId == bankId));

        return rows.Select(q => QuestionResponse.From(q, SourceOf(q, sources))).ToList();
    }

    /// <summary>A hand-written question is Ready from the start.</summary>
    [HttpPost("banks/{bankId:long}/questions")]
    public async Task<ActionResult<QuestionResponse>> Create(long bankId, QuestionInput input)
    {
        if (!await db.Banks.OwnsAsync(User.GetUserId(), bankId)) return ApiProblems.NotFound(HttpContext);

        var (content, errors) = QuestionValidator.Check(input);
        if (content is null) return ApiProblems.ValidationFailed(HttpContext, errors);

        var now = clock.GetUtcNow();
        var question = new Question
        {
            BankId = bankId,
            Origin = QuestionOrigin.Manual,
            Status = QuestionStatus.Ready,
            CreatedAt = now,
            UpdatedAt = now,
        };
        Write(question, content);
        db.Questions.Add(question);
        await db.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, QuestionResponse.From(question, null));
    }

    /// <summary>Editing keeps the status, the origin and what the generator recorded. An imported question has
    /// been checked once it's saved, so its flags and dropped choices go.</summary>
    [HttpPut("questions/{id:long}")]
    public async Task<ActionResult<QuestionResponse>> Update(long id, QuestionInput input)
    {
        var question = await FindAsync(id);
        if (question is null) return ApiProblems.NotFound(HttpContext);

        var (content, errors) = QuestionValidator.Check(input);
        if (content is null) return ApiProblems.ValidationFailed(HttpContext, errors);

        question.CheckExplanation = ExplanationCheck.After(question, content);
        question.UpdatedAt = clock.GetUtcNow();
        Write(question, content);
        question.ImportFlags = [];
        question.DroppedOptions = [];
        await db.SaveChangesAsync();

        return await ResponseAsync(question);
    }

    [HttpPatch("questions/{id:long}/status")]
    public async Task<ActionResult<QuestionResponse>> SetStatus(long id, QuestionStatusRequest request)
    {
        var question = await FindAsync(id);
        if (question is null) return ApiProblems.NotFound(HttpContext);

        if (EnumText.Parse<QuestionStatus>(InputText.Clean(request.Status)) is not { } status) return StatusInvalid();

        // Only an imported draft can be without an answer, and nobody could be asked it.
        if (status == QuestionStatus.Ready && question.Answer.Length == 0)
        {
            return ApiProblems.Result(HttpContext, StatusCodes.Status409Conflict, ErrorCodes.AnswerNeeded);
        }

        question.Status = status;
        question.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync();

        return await ResponseAsync(question);
    }

    [HttpPost("banks/{bankId:long}/questions/mark-all-ready")]
    public async Task<ActionResult<MarkAllReadyResponse>> MarkAllReady(long bankId)
    {
        if (!await db.Banks.OwnsAsync(User.GetUserId(), bankId)) return ApiProblems.NotFound(HttpContext);

        var now = clock.GetUtcNow();
        var drafts = db.Questions.OwnedBy(User.GetUserId())
            .Where(q => q.BankId == bankId && q.Status == QuestionStatus.Draft);
        var updated = await drafts
            .Where(q => q.Answer != "")
            .ExecuteUpdateAsync(changes => changes
                .SetProperty(q => q.Status, QuestionStatus.Ready)
                .SetProperty(q => q.UpdatedAt, now));
        var needAnswer = await drafts.CountAsync(q => q.Answer == "");

        return new MarkAllReadyResponse(updated, needAnswer);
    }

    [HttpDelete("questions/{id:long}")]
    public async Task<IActionResult> Delete(long id)
    {
        var deleted = await db.Questions.OwnedBy(User.GetUserId()).Where(q => q.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? ApiProblems.NotFound(HttpContext) : NoContent();
    }

    /// <summary>Deletes the picked questions of one bank. A POST, not a DELETE with a body, which some proxies
    /// drop. An id from another bank or user is left alone, as if it weren't in the list.</summary>
    [HttpPost("banks/{bankId:long}/questions/delete")]
    public async Task<ActionResult<DeleteQuestionsResponse>> DeleteMany(long bankId, DeleteQuestionsRequest request)
    {
        if (!await db.Banks.OwnsAsync(User.GetUserId(), bankId)) return ApiProblems.NotFound(HttpContext);

        var ids = request.Ids?.Distinct().ToList() ?? [];
        if (ids.Count == 0)
        {
            return ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]>
            {
                ["ids"] = [ErrorCodes.NoQuestionsPicked],
            });
        }

        var deleted = await db.Questions.OwnedBy(User.GetUserId())
            .Where(q => q.BankId == bankId && ids.Contains(q.Id))
            .ExecuteDeleteAsync();

        return new DeleteQuestionsResponse(deleted);
    }

    private async Task<QuestionResponse> ResponseAsync(Question question)
    {
        var sources = await SourcesAsync(db.Sources.Where(s => s.Id == question.SourceId));
        return QuestionResponse.From(question, SourceOf(question, sources));
    }

    // Only the kind and the label: a source's text and result can be large.
    private Task<Dictionary<long, QuestionSource>> SourcesAsync(IQueryable<Source> sources) =>
        sources.OwnedBy(User.GetUserId())
            .Select(s => new { s.Id, s.Kind, s.Label })
            .ToDictionaryAsync(s => s.Id, s => new QuestionSource(s.Kind, s.Label));

    private static QuestionSource? SourceOf(Question question, Dictionary<long, QuestionSource> sources) =>
        question.SourceId is { } id ? sources.GetValueOrDefault(id) : null;

    private Task<Question?> FindAsync(long id) =>
        db.Questions.OwnedBy(User.GetUserId()).SingleOrDefaultAsync(q => q.Id == id);

    private ObjectResult StatusInvalid() => ApiProblems.ValidationFailed(HttpContext, new Dictionary<string, string[]>
    {
        ["status"] = [ErrorCodes.StatusInvalid],
    });

    private static void Write(Question question, QuestionContent content)
    {
        question.Format = content.Format;
        question.Prompt = content.Prompt;
        question.Answer = content.Answer;
        question.Items = content.Items;
        question.WrongOptions = content.WrongOptions;
        question.AcceptedAnswers = content.AcceptedAnswers;
        question.Explanation = content.Explanation;
    }
}
