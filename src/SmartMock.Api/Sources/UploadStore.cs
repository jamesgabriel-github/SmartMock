using Microsoft.Extensions.Options;
using SmartMock.Api.Config;

namespace SmartMock.Api.Sources;

/// <summary>Where an uploaded file waits for its job: a temporary folder, never wwwroot. The job deletes it.
/// The name comes from the source's id, so nothing the user typed is part of a path.</summary>
public sealed class UploadStore(IOptions<UploadsOptions> options)
{
    private readonly string _folder =
        options.Value.TempDirectory ?? Path.Combine(Path.GetTempPath(), "smartmock-uploads");

    public string PathFor(long sourceId) => Path.Combine(_folder, $"source-{sourceId}.upload");

    public async Task SaveAsync(long sourceId, byte[] content, CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(_folder);
        await File.WriteAllBytesAsync(PathFor(sourceId), content, cancellationToken);
    }

    public Task<byte[]> ReadAsync(long sourceId, CancellationToken cancellationToken) =>
        File.ReadAllBytesAsync(PathFor(sourceId), cancellationToken);

    public void Delete(long sourceId)
    {
        var path = PathFor(sourceId);
        if (File.Exists(path)) File.Delete(path);
    }
}
