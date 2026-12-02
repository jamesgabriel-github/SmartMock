using Hangfire;

namespace SmartMock.Api.Sources;

/// <summary>Hands a source to the background job. Tests swap it, and run the job themselves.</summary>
public interface IGenerationQueue
{
    void Enqueue(long sourceId);
}

public sealed class HangfireGenerationQueue(IBackgroundJobClient jobs) : IGenerationQueue
{
    // Only the id goes into Hangfire's tables. Hangfire fills in the token when it runs the job.
    public void Enqueue(long sourceId) =>
        jobs.Enqueue<GenerateFromSourceJob>(job => job.RunAsync(sourceId, CancellationToken.None));
}
