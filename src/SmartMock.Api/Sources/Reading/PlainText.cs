using System.Text;

namespace SmartMock.Api.Sources.Reading;

/// <summary>A .txt or .md file's characters: UTF-8 or UTF-16, and otherwise Windows-1252, which older
/// Windows editors save.</summary>
public static class PlainText
{
    private static readonly UTF8Encoding StrictUtf8 = new(false, throwOnInvalidBytes: true);

    public static string Decode(byte[] content)
    {
        Encoding? marked = content switch
        {
            [0xEF, 0xBB, 0xBF, ..] => Encoding.UTF8,
            [0xFF, 0xFE, ..] => Encoding.Unicode,
            [0xFE, 0xFF, ..] => Encoding.BigEndianUnicode,
            _ => null,
        };
        if (marked is not null)
        {
            var mark = marked.Preamble.Length;
            return marked.GetString(content, mark, content.Length - mark);
        }

        try
        {
            return StrictUtf8.GetString(content);
        }
        catch (DecoderFallbackException)
        {
            return CodePagesEncodingProvider.Instance.GetEncoding(1252)!.GetString(content);
        }
    }
}
