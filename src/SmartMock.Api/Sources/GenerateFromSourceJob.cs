using System.Security.Cryptography;
using System.Text;
using Hangfire;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Sources.Reading;
using SmartMock.Api.Sources.Web;
using SmartMock.Generation;

namespace SmartMock.Api.Sources;

/// <summary>
/// One generation run (docs/06 section 5.3): get the text, clean and cut it, run the generator and keep the
/// result on the source. It logs the source's id and a hash of its text, never the text.
/// </summary>
public sealed class GenerateFromSourceJob(
    AppDbContext db,
    WebDownloader downloader,
    UploadStore uploads,
    IQuestionGenerator generator,
    IOptions<GenerationOptions> options,
    TimeProvider clock,
    ILogger<GenerateFromSourceJob> logger)
{
    // No retries: a source that failed would only fail again, and the user can simply ask again.
    [AutomaticRetry(Attempts = 0)]
    public async Task RunAsync(long sourceId, CancellationToken cancellationToken)
    {
        var source = await db.Sources.SingleOrDefaultAsync(s => s.Id == sourceId, cancellationToken);
        if (source is null || source.Status is SourceState.Done or SourceState.Failed)
        {
            // The bank was deleted while the source waited, or the job already ran.
            uploads.Delete(sourceId);
            return;
        }

        try
        {
            await GenerateAsync(source, cancellationToken);
            logger.LogInformation("Source {SourceId} is done. Text hash {TextHash}.", sourceId, source.TextHash);
        }
        catch (SourceException error)
        {
            logger.LogInformation(
                error.InnerException, "Source {SourceId} failed with {ErrorCode}.", sourceId, error.Code);
            await FailAsync(sourceId, error.Code);
        }
        // The server is stopping. The source and its upload stay for the next run.
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception error)
        {
            logger.LogError(error, "Source {SourceId} failed.", sourceId);
            await FailAsync(sourceId, ErrorCodes.GenerationFailed);
        }

        uploads.Delete(sourceId);
    }

    private async Task GenerateAsync(Source source, CancellationToken cancellationToken)
    {
        source.Status = SourceState.Extracting;
        await db.SaveChangesAsync(cancellationToken);

        var limit = options.Value.MaxTextChars;
        var raw = await ReadAsync(source, limit, cancellationToken);
        var (text, cut) = SourceText.Prepare(raw.Text, limit);

        source.ExtractedText = text;
        source.TextTruncated = cut || raw.CutShort;
        source.TextHash = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));
        // A scanned PDF gives nothing, or only its page numbers.
        if (!text.Any(char.IsLetter)) throw new SourceException(ErrorCodes.NoTextFound);

        source.Status = SourceState.Generating;
        await db.SaveChangesAsync(cancellationToken);

        var result = await generator.GenerateAsync(
            new GenerationRequest { Text = text, Count = options.Value.QuestionsPerRun, SourceId = source.Id },
            cancellationToken);
        if (result.Questions.Count == 0) throw new SourceException(ErrorCodes.NoQuestions);

        source.Result = StoredResult.Write(result);
        source.Status = SourceState.Done;
        source.FinishedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<ExtractedText> ReadAsync(Source source, int limit, CancellationToken cancellationToken)
    {
        // Spaces and line breaks go in cleaning, so a reader collects well past the limit before it stops.
        var enough = limit * 2;
        switch (source.Kind)
        {
            case SourceKind.Url:
                var download = await downloader.DownloadAsync(new Uri(source.Url!), cancellationToken);
                // A redirect may have led somewhere else.
                source.Label = download.Address.Host;
                return SourceReader.Download(download, enough, cancellationToken);

            case SourceKind.File:
                var kind = FileTypes.FromName(source.FileName!)
                    ?? throw new SourceException(ErrorCodes.FileUnreadable);
                var content = await uploads.ReadAsync(source.Id, cancellationToken);
                return SourceReader.File(kind, content, enough, cancellationToken);

            default:
                // Pasted text far over the limit was already shortened when it came in.
                return new ExtractedText(source.ExtractedText ?? "", source.TextTruncated);
        }
    }

    // Written straight to the row: whatever went wrong may have left the tracked copy unsaveable.
    private async Task FailAsync(long sourceId, string code)
    {
        db.ChangeTracker.Clear();
        var now = clock.GetUtcNow();
        await db.Sources.Where(s => s.Id == sourceId).ExecuteUpdateAsync(changes => changes
            .SetProperty(s => s.Status, SourceState.Failed)
            .SetProperty(s => s.ErrorCode, code)
            .SetProperty(s => s.FinishedAt, now));
    }
}
