using SmartMock.Api.Config;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Questions;
using SmartMock.Api.Sources.Reading;

namespace SmartMock.Api.Sources;

/// <summary>An upload that passed the checks of CLAUDE.md's Security rules, read into memory.</summary>
/// <param name="Name">Only the name's last part, and only for show: it's never used as a path.</param>
public sealed record UploadedFile(string Name, FileKind Kind, byte[] Content)
{
    /// <summary>The file, or the code that says why it's turned down.</summary>
    public static async Task<(UploadedFile? File, string? Error)> ReadAsync(
        IFormFile? file, UploadsOptions rules, CancellationToken cancellationToken)
    {
        if (file is null) return (null, ErrorCodes.FileMissing);

        var name = InputText.Clean(Path.GetFileName(file.FileName));
        if (FileTypes.FromName(name) is not { } kind
            || !rules.Types.Contains(Path.GetExtension(name), StringComparer.OrdinalIgnoreCase))
        {
            return (null, ErrorCodes.FileType);
        }

        if (file.Length > rules.MaxBytes) return (null, ErrorCodes.FileTooLarge);

        var content = new byte[file.Length];
        await using (var stream = file.OpenReadStream())
        {
            await stream.ReadExactlyAsync(content, cancellationToken);
        }

        return FileTypes.Matches(kind, content)
            ? (new UploadedFile(Shorten(name), kind, content), null)
            : (null, ErrorCodes.FileType);
    }

    // Keeps the extension, which says how the file is read.
    private static string Shorten(string name)
    {
        if (name.Length <= Source.FileNameMaxLength) return name;

        var extension = Path.GetExtension(name);
        return name[..(Source.FileNameMaxLength - extension.Length)] + extension;
    }
}
