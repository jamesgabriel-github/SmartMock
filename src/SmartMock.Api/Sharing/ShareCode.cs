using System.Security.Cryptography;
using SmartMock.Api.Config;

namespace SmartMock.Api.Sharing;

/// <summary>Share codes (docs/06 section 4.4): stored as capitals without the dash.</summary>
public static class ShareCode
{
    /// <summary>The code in what someone typed or pasted: any letter case, spaces, the dash, or a link with the
    /// code after /s/. Anything from ? or # on is dropped from a link, because chat apps add it
    /// (Gab, 2026-12-03). Null if it isn't a code.</summary>
    public static string? Read(string? typed, SharingOptions options)
    {
        if (typed is null) return null;
        // A link sent as one part of a path arrives with its slashes still escaped.
        var text = typed.Trim().ToUpperInvariant().Replace("%2F", "/", StringComparison.Ordinal);

        var link = text.IndexOf("/S/", StringComparison.Ordinal);
        if (link >= 0)
        {
            text = text[(link + 3)..];
            var extra = text.IndexOfAny(['?', '#']);
            if (extra >= 0) text = text[..extra];
            text = text.TrimEnd('/');
        }

        var code = string.Concat(text.Where(c => c != '-' && !char.IsWhiteSpace(c)));
        return code.Length == options.CodeLength && code.All(options.CodeAlphabet.Contains) ? code : null;
    }
}

/// <summary>Makes new codes. An interface so a test can force the rare clash with a code in use.</summary>
public interface IShareCodeMaker
{
    string New();
}

/// <summary>Codes from a cryptographically secure generator, with nothing to do with the bank.</summary>
public sealed class RandomShareCodeMaker(Microsoft.Extensions.Options.IOptions<SharingOptions> options) : IShareCodeMaker
{
    public string New() =>
        RandomNumberGenerator.GetString(options.Value.CodeAlphabet, options.Value.CodeLength);
}
