using System.Text.RegularExpressions;
using SmartMock.Generation.Detection;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Answers;

/// <summary>The spellings saved with an answer, so a typed answer written differently still counts.</summary>
public sealed class AcceptedAnswerBuilder
{
    private readonly EnglishRules _english;
    private readonly WordForms _forms;
    private readonly FilipinoRules? _filipino;
    private readonly Regex? _filipinoArticle;

    public AcceptedAnswerBuilder(EnglishRules rules, WordForms forms)
    {
        _english = rules;
        _forms = forms;
    }

    /// <summary>For answers from Filipino sentences, which may hold English words too.</summary>
    public AcceptedAnswerBuilder(FilipinoRules rules, EnglishRules english, WordForms forms)
        : this(english, forms)
    {
        _filipino = rules;
        _filipinoArticle = Patterns.Build($@"^(?i:{Patterns.AnyOf(rules.Articles.Union(english.Articles))})\s+");
    }

    /// <summary>The answer first, then its other forms. For an enumeration, its items.</summary>
    public IReadOnlyList<string> Build(Candidate candidate, IReadOnlyList<AcronymPair> acronyms)
    {
        if (candidate.Items is { } items)
        {
            return items;
        }

        var bare = _filipinoArticle?.Replace(candidate.Answer, "") ?? _forms.WithoutArticle(candidate.Answer);
        List<string> accepted = [candidate.Answer, bare];

        // No singular or plural for a Filipino sentence's words: "datos" isn't the plural of "dato".
        if (candidate.Kind == AnswerKind.Term && _filipino is null && _forms.OtherNumber(bare) is { } other)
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

        if (candidate.Kind == AnswerKind.Number)
        {
            if (WithoutLinker(bare) is { } unlinked)
            {
                accepted.Add(unlinked);
            }

            if (InDigits(bare) is { } digits)
            {
                accepted.Add(digits);
            }
        }

        accepted.AddRange(accepted.Select(WordForms.WithoutAccents).ToList());

        return [.. accepted.Distinct(StringComparer.Ordinal)];
    }

    // "June 12, 1898" is also "12 June 1898". A date without a day has only one order.
    private IEnumerable<string> OtherOrders(string answer) =>
        DateAnswer.Read(answer) is { Day: { } day } date
            ? DateOrders(date.Month).Select(order => QuestionBuilder.Fill(
                order, ("month", date.Month), ("day", $"{day}"), ("year", $"{date.Year}")))
            : [];

    // "ika-12 ng" goes only with a Filipino month.
    private IReadOnlyList<string> DateOrders(string month) =>
        _filipino?.Months.Contains(month) == true ? _filipino.OtherDateOrders : _english.OtherDateOrders;

    // "20 milyong", as in "20 milyong dolyar", is also "20 milyon".
    private string? WithoutLinker(string answer)
    {
        if (_filipino is null || NumberAnswer.Read(answer) is not { } number)
        {
            return null;
        }

        return new[] { 1, 2 }
            .Where(length => number.Unit.Length > length && number.Unit.EndsWith("ng"[^length..], StringComparison.Ordinal))
            .Where(length => _filipino.NumberUnits.Contains(number.Unit[..^length]))
            .Select(length => answer[..^length])
            .FirstOrDefault();
    }

    // "20 million" is also "20,000,000".
    private string? InDigits(string answer) =>
        NumberAnswer.Read(answer) is { } number
        && (_english.LargeNumberUnits.TryGetValue(number.Unit, out var size)
            || (_filipino?.LargeNumberUnits.TryGetValue(number.Unit, out size) ?? false))
        && number.Value <= decimal.MaxValue / size
            ? NumberAnswer.Write(number.Value * size, commas: true)
            : null;
}
