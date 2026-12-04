using System.IO.Compression;

namespace SmartMock.Api.Sources.Reading;

/// <summary>A .docx is a zip, and a small one can unpack into far more than a document ever holds.</summary>
internal static class DocxZip
{
    private const long MaxUnpackedBytes = 100 * 1024 * 1024;

    /// <exception cref="InvalidDataException">The document unpacks to more than SmartMock reads.</exception>
    public static void CheckSize(byte[] content)
    {
        using var zip = new ZipArchive(new MemoryStream(content), ZipArchiveMode.Read);
        if (zip.Entries.Sum(entry => entry.Length) > MaxUnpackedBytes)
        {
            throw new InvalidDataException("The document unpacks to more than SmartMock reads.");
        }
    }
}
