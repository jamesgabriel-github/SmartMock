using System.IO.Compression;
using System.Text;

namespace SmartMock.Api.Sources.Reading;

public enum FileKind
{
    Text,
    Markdown,
    Pdf,
    Docx,
}

/// <summary>The files SmartMock reads, told apart by their name and by what's inside them.</summary>
public static class FileTypes
{
    // A PDF's header may have a little junk before it.
    private const int PdfHeaderWindow = 1024;

    public static FileKind? FromName(string fileName) => Path.GetExtension(fileName).ToLowerInvariant() switch
    {
        ".txt" => FileKind.Text,
        ".md" => FileKind.Markdown,
        ".pdf" => FileKind.Pdf,
        ".docx" => FileKind.Docx,
        _ => null,
    };

    /// <summary>Whether the content is what the name says. The stream is read from its start.</summary>
    public static bool Matches(FileKind kind, byte[] content) => kind switch
    {
        FileKind.Pdf => IsPdf(content),
        // A password-protected .docx isn't a zip. It gets through, to be reported as one we can't open.
        FileKind.Docx => IsDocx(content) || IsProtectedOffice(content),
        _ => IsText(content),
    };

    public static bool IsPdf(byte[] content) =>
        content.AsSpan(0, Math.Min(content.Length, PdfHeaderWindow)).IndexOf("%PDF-"u8) >= 0;

    public static bool IsDocx(byte[] content)
    {
        if (!IsZip(content)) return false;

        try
        {
            using var zip = new ZipArchive(new MemoryStream(content), ZipArchiveMode.Read);
            return zip.GetEntry("word/document.xml") is not null && zip.GetEntry("[Content_Types].xml") is not null;
        }
        catch (InvalidDataException)
        {
            return false;
        }
    }

    private static bool IsZip(byte[] content) => content.AsSpan().StartsWith("PK\u0003\u0004"u8);

    private static bool IsProtectedOffice(byte[] content) =>
        content.AsSpan().StartsWith((ReadOnlySpan<byte>)[0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1])
        && content.AsSpan().IndexOf(Encoding.Unicode.GetBytes("EncryptedPackage")) >= 0;

    private static bool IsText(byte[] content)
    {
        // UTF-16 has zero bytes all through it, and says what it is at the start.
        if (content.AsSpan().StartsWith((ReadOnlySpan<byte>)[0xFF, 0xFE])
            || content.AsSpan().StartsWith((ReadOnlySpan<byte>)[0xFE, 0xFF]))
        {
            return true;
        }

        if (content.AsSpan().StartsWith("%PDF-"u8) || IsZip(content) || content.AsSpan().IndexOf((byte)0) >= 0)
        {
            return false;
        }

        // Pictures and programs are full of control bytes; notes hold next to none.
        var controls = content.Count(b => b < 0x20 && b is not (0x09 or 0x0A or 0x0B or 0x0C or 0x0D));
        return controls <= content.Length / 100;
    }
}
