using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Data;
using SmartMock.Api.Sources;

namespace SmartMock.Api.Jobs;

/// <summary>
/// The daily tidying up (docs/06 section 5.3): tests that were never finished and sources whose drafts were never
/// saved. It works across all users, since nobody asked for it. It logs counts only.
/// </summary>
public sealed class CleanUpJob(
    AppDbContext db,
    UploadStore uploads,
    TimeProvider clock,
    IOptions<TestOptions> tests,
    IOptions<GenerationOptions> generation,
    ILogger<CleanUpJob> logger)
{
    public async Task RunAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var attempts = await DeleteUnfinishedTestsAsync(now, cancellationToken);
        var sources = await DeleteUnsavedSourcesAsync(now, cancellationToken);
        logger.LogInformation(
            "Clean-up deleted {Attempts} unfinished tests and {Sources} unsaved sources.", attempts, sources);
    }

    private Task<int> DeleteUnfinishedTestsAsync(DateTimeOffset now, CancellationToken cancellationToken)
    {
        var startedBefore = now.AddHours(-tests.Value.UnfinishedMaxAgeHours);

        // The database deletes the answers with them. A test being submitted at this moment is locked, and once
        // it's finished it no longer matches.
        return db.Attempts
            .Where(a => a.FinishedAt == null && a.StartedAt < startedBefore)
            .ExecuteDeleteAsync(cancellationToken);
    }

    private async Task<int> DeleteUnsavedSourcesAsync(DateTimeOffset now, CancellationToken cancellationToken)
    {
        var createdBefore = now.AddDays(-generation.Value.UnsavedSourceDays);
        var unsaved = db.Sources.Where(s => s.DraftsSavedAt == null && s.CreatedAt < createdBefore);
        var ids = await unsaved.Select(s => s.Id).ToListAsync(cancellationToken);

        // A job deletes its own upload, but one cut short by a crash may have left the file behind. Files go
        // first, so a delete that fails here is tried again with the source still listed.
        foreach (var id in ids) uploads.Delete(id);

        return await unsaved.Where(s => ids.Contains(s.Id)).ExecuteDeleteAsync(cancellationToken);
    }
}
