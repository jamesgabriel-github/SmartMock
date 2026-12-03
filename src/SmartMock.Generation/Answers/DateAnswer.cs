using System.Globalization;
using System.Text.RegularExpressions;

namespace SmartMock.Generation.Answers;

/// <summary>
/// "June 12, 1898", "June 1898" or "ika-12 ng Hunyo, 1898", taken apart. <paramref name="Day"/> is null
/// without one, and <paramref name="Ordinal"/> is true for the "ika-" form.
/// </summary>
public sealed partial record DateAnswer(string Month, int? Day, int Year, bool Ordinal = false)
{
    public static DateAnswer? Read(string text)
    {
        var match = Shape().Match(text);
        var ordinal = !match.Success;
        if (ordinal)
        {
            match = OrdinalShape().Match(text);
        }

        if (!match.Success)
        {
            return null;
        }

        int? day = match.Groups["day"].Success
            ? int.Parse(match.Groups["day"].Value, CultureInfo.InvariantCulture)
            : null;

        return new DateAnswer(
            match.Groups["month"].Value,
            day,
            int.Parse(match.Groups["year"].Value, CultureInfo.InvariantCulture),
            ordinal);
    }

    // [0-9], not \d, so that only digits int.Parse can read get through.
    [GeneratedRegex(@"^(?<month>\p{L}+)\s+(?:(?<day>[0-9]{1,2}),\s*)?(?<year>[0-9]{4})$")]
    private static partial Regex Shape();

    [GeneratedRegex(@"^[Ii]ka-(?<day>[0-9]{1,2})\s+ng\s+(?<month>\p{L}+),?\s+(?<year>[0-9]{4})$")]
    private static partial Regex OrdinalShape();
}
