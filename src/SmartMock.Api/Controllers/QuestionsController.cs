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
        if (!await OwnsBankAsync(bankId)) return ApiProblems.NotFound(HttpContext);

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
        return rows.Select(QuestionResponse.From).ToList();
    }

    /// <summary>A hand-written question is Ready from the start.</summary>
    [HttpPost("banks/{bankId:long}/questions")]
    public async Task<ActionResult<QuestionResponse>> Create(long bankId, QuestionInput input)
    {
        if (!await OwnsBankAsync(bankId)) return ApiProblems.NotFound(HttpContext);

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

        return StatusCode(StatusCodes.Status201Created, QuestionResponse.From(question));
    }

    /// <summary>Editing keeps the status, the origin and what the generator recorded.</summary>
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
        await db.SaveChangesAsync();

        return QuestionResponse.From(question);
    }

    [HttpPatch("questions/{id:long}/status")]
    public async Task<ActionResult<QuestionResponse>> SetStatus(long id, QuestionStatusRequest request)
    {
        var question = await FindAsync(id);
        if (question is null) return ApiProblems.NotFound(HttpContext);

        if (EnumText.Parse<QuestionStatus>(InputText.Clean(request.Status)) is not { } status) return StatusInvalid();

        question.Status = status;
        question.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync();

        return QuestionResponse.From(question);
    }

    [HttpPost("banks/{bankId:long}/questions/mark-all-ready")]
    public async Task<ActionResult<MarkAllReadyResponse>> MarkAllReady(long bankId)
    {
        if (!await OwnsBankAsync(bankId)) return ApiProblems.NotFound(HttpContext);

        var now = clock.GetUtcNow();
        var updated = await db.Questions.OwnedBy(User.GetUserId())
            .Where(q => q.BankId == bankId && q.Status == QuestionStatus.Draft)
            .ExecuteUpdateAsync(changes => changes
                .SetProperty(q => q.Status, QuestionStatus.Ready)
                .SetProperty(q => q.UpdatedAt, now));

        return new MarkAllReadyResponse(updated);
    }

    [HttpDelete("questions/{id:long}")]
    public async Task<IActionResult> Delete(long id)
    {
        var deleted = await db.Questions.OwnedBy(User.GetUserId()).Where(q => q.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? ApiProblems.NotFound(HttpContext) : NoContent();
    }

    private Task<bool> OwnsBankAsync(long bankId) => db.Banks.OwnedBy(User.GetUserId()).AnyAsync(b => b.Id == bankId);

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
