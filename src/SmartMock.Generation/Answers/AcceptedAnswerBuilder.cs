using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Answers;

/// <summary>The spellings saved with an answer, so a typed answer written differently still counts.</summary>
public sealed class AcceptedAnswerBuilder(EnglishRules rules, WordForms forms)
{
    /// <summary>The answer first, then its other forms. For an enumeration, its items.</summary>
    public IReadOnlyList<string> Build(Candidate candidate, IReadOnlyList<AcronymPair> acronyms)
    {
        if (candidate.Items is { } items)
        {
            return items;
        }

        var bare = forms.WithoutArticle(candidate.Answer);
        List<string> accepted = [candidate.Answer, bare];

        if (candidate.Kind == AnswerKind.Term && forms.OtherNumber(bare) is { } other)
        {
            accepted.Add(other);
        }

        foreach (var pair in acronyms)
        {
            if (string.Equals(pair.Long, bare, StringComparison.OrdinalIgnoreCase))
            {
                accepted.Add(pair.Short);
            }
            else if (pair.Short == bare)
            {
                accepted.Add(pair.Long);
            }
        }

        if (candidate.Kind == AnswerKind.Date)
        {
            accepted.AddRange(OtherOrders(bare));
        }

        if (candidate.Kind == AnswerKind.Number && InDigits(bare) is { } digits)
        {
            accepted.Add(digits);
        }

        accepted.AddRange(accepted.Select(WordForms.WithoutAccents).ToList());

        return [.. accepted.Distinct(StringComparer.Ordinal)];
    }

    // "June 12, 1898" is also "12 June 1898". A date without a day has only one order.
    private IEnumerable<string> OtherOrders(string answer) =>
        DateAnswer.Read(answer) is { Day: { } day } date
            ? rules.OtherDateOrders.Select(order => QuestionBuilder.Fill(
                order, ("month", date.Month), ("day", $"{day}"), ("year", $"{date.Year}")))
            : [];

    // "20 million" is also "20,000,000".
    private string? InDigits(string answer) =>
        NumberAnswer.Read(answer) is { } number
        && rules.LargeNumberUnits.TryGetValue(number.Unit, out var size)
        && number.Value <= decimal.MaxValue / size
            ? NumberAnswer.Write(number.Value * size, commas: true)
            : null;
}
