using System.Globalization;
using System.Text.RegularExpressions;

namespace SmartMock.Generation.Answers;

/// <summary>
/// A number and its unit, such as "20 million" or "3.5%". <paramref name="UnitText"/> is the unit as written,
/// with any space before it, so that a new value can be put in front of it.
/// </summary>
public sealed partial record NumberAnswer(decimal Value, string UnitText, int Decimals, bool HasCommas)
{
    public string Unit => UnitText.Trim().ToLowerInvariant();

    /// <summary>Null if this isn't a number, or is too long to work with.</summary>
    public static NumberAnswer? Read(string text)
    {
        var match = Shape().Match(text);
        if (!match.Success)
        {
            return null;
        }

        var digits = match.Groups["value"].Value;
        if (!decimal.TryParse(
            digits.Replace(",", ""), NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var value))
        {
            return null;
        }

        var point = digits.IndexOf('.');
        return new NumberAnswer(
            value, match.Groups["unit"].Value, point < 0 ? 0 : digits.Length - point - 1, digits.Contains(','));
    }

    /// <summary>Digits with no trailing zeros, with or without thousands separators.</summary>
    public static string Write(decimal value, bool commas) =>
        value.ToString(commas ? "#,0.##########" : "0.##########", CultureInfo.InvariantCulture);

    [GeneratedRegex(@"^(?<value>(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]+)?)(?<unit>\s*%|\s+\p{L}+)?$")]
    private static partial Regex Shape();
}
