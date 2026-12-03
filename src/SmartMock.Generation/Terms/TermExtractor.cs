using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Terms;

/// <summary>Finds names, dates, years, numbers, acronyms and key terms in a sentence.</summary>
public sealed partial class TermExtractor
{
    private readonly LanguageRules _rules;
    private readonly Regex _name;
    private readonly Regex _titleBefore;
    private readonly Regex _date;
    private readonly Regex _partOfDate;
    private readonly Regex _year;
    private readonly Regex _number;
    private readonly Regex _keyTerm;
    private readonly HashSet<string> _starters;
    private readonly HashSet<string> _stopwords;
    private readonly HashSet<string> _common;
    private readonly HashSet<string> _months;
    private readonly HashSet<string> _numberUnits;
    private readonly IReadOnlyList<string> _nonPersonNameWords;

    public TermExtractor(EnglishRules rules)
        : this(rules, Lists.Of(rules))
    {
    }

    /// <summary>
    /// For Filipino sentences. English words are common in them, so the English months, units, stop words
    /// and the like count as well.
    /// </summary>
    public TermExtractor(FilipinoRules rules, EnglishRules english)
        : this(rules, Lists.Of(rules, english))
    {
    }

    private TermExtractor(LanguageRules rules, Lists lists)
    {
        _rules = rules;
        _starters = new(lists.Starters, StringComparer.Ordinal);
        _stopwords = new(lists.Stopwords, StringComparer.Ordinal);
        _common = new(lists.CommonWords, StringComparer.OrdinalIgnoreCase);
        _months = new(lists.Months, StringComparer.Ordinal);
        _numberUnits = new(lists.NumberUnits, StringComparer.Ordinal);
        _nonPersonNameWords = lists.NonPersonNameWords;

        var months = AnyOf(lists.Months);
        var wordUnits = AnyOf(lists.NumberUnits.Where(unit => unit != "%"));

        // A capitalised word or an initial, then more of them, perhaps joined by "of" and the like.
        const string part = @"(?:\p{Lu}\.(?=\s?\p{Lu})|\p{Lu}[\p{L}\p{Nd}'\-]*)";
        _name = Build($@"(?<![\p{{L}}\p{{Nd}}]|\p{{L}}-){part}(?:(?:\s+(?:(?:{AnyOf(rules.NameConnectors)})\s+)?|(?<=\.)){part})*");
        _titleBefore = Build($@"(?<!\p{{L}})(?i:{AnyOf(lists.TitleNouns)})\s+[""']?$");

        // Dates written another way, such as "ika-12 ng Hunyo, 1898", with or without the comma.
        var parts = new Dictionary<string, string> { ["day"] = @"\d{1,2}", ["month"] = months, ["year"] = @"\d{4}" };
        var otherForms = string.Concat(lists.DateForms
            .SelectMany(form => new[] { form, form.Replace(",", "") })
            .Distinct()
            .Select(form => $"|(?i:{Patterns.FromShape(form, parts)})"));

        _date = Build($@"(?<!\p{{L}})(?:(?:{months})\s+(?:\d{{1,2}},\s*)?\d{{4}}{otherForms})(?!\d)");
        _partOfDate = Build($@"(?<!\p{{L}})(?:{months})\s+\d{{1,2}}(?:,\s*\d{{4}})?(?!\d)|(?<!\d)\d{{1,2}}\s+(?:ng\s+)?(?:{months})(?!\p{{L}})");

        // Digits that aren't part of a word ("CO2", "COVID-19"), a longer number or a time.
        const string before = @"(?<![\p{L}\p{Nd}.,]|\p{L}-|\p{Nd}:)";
        const string after = @"(?![\p{L}\p{Nd}]|[.,:]\p{Nd})";
        _year = Build($@"{before}(?:1\d{{3}}|20\d{{2}}){after}(?!\s+(?:{wordUnits})(?!\p{{L}})|\s*%)");
        _number = Build($@"{before}(?:\d{{1,3}}(?:,\d{{3}})+|\d+)(?:\.\d+)?{after}(?<unit>\s*%|\s+(?:{wordUnits})(?!\p{{L}}))?");

        var rest = rules.Limits.KeyTermMinLength - 1;
        var word = $@"\p{{Ll}}[\p{{Ll}}\-]{{{rest},}}";
        _keyTerm = Build($@"(?<![\p{{L}}\p{{Nd}}\-])(?i:{AnyOf(rules.KeyTermMarkers)})\s+(?<term>{word}(?:\s+{word})?)(?!\p{{L}})");
    }

    /// <summary>The names in a sentence, in order, without a leading "The" and the like.</summary>
    public IReadOnlyList<Span> Names(string sentence, TextProfile profile)
    {
        var names = new List<Span>();
        var first = Words.FirstLetter(sentence);

        foreach (Match match in _name.Matches(sentence))
        {
            var start = match.Index;
            var text = match.Value;
            var trimmed = false;

            // At the start of a sentence, words such as "The" and "Under" aren't part of the name.
            if (start == first)
            {
                while (FirstWordOf(text) is var head && (_starters.Contains(head) || (trimmed && _rules.NameConnectors.Contains(head))))
                {
                    var next = text[head.Length..].TrimStart();
                    start += text.Length - next.Length;
                    text = next;
                    trimmed = true;
                    if (text.Length == 0)
                    {
                        break;
                    }
                }
            }

            text = text.TrimEnd('\'', '-');
            if (text.EndsWith("'s", StringComparison.Ordinal))
            {
                text = text[..^2];
            }

            if (text.Length < 2 || _months.Contains(text))
            {
                continue;
            }

            // A lone capitalised first word is only a name if the text shows it is one.
            if (!trimmed && start == first && !text.Contains(' ') && !profile.IsProper(text))
            {
                continue;
            }

            names.Add(new Span(start, text));
        }

        return names;
    }

    /// <summary>
    /// For English sentences, a rough guess: 2 to 4 words, no "of" or "the", and no word such as Treaty or
    /// University. Filipino marks its persons with "si" and the like, so it needs no guess.
    /// </summary>
    public bool IsPerson(string name)
    {
        var words = Words.Split(name);
        return words.Length >= _rules.Limits.PersonMinWords
            && words.Length <= _rules.Limits.PersonMaxWords
            && !words.Any(word => word is "of" or "the" || _nonPersonNameWords.Contains(word));
    }

    /// <summary>Whether the name follows a word such as "the novel".</summary>
    public bool IsTitle(string sentence, Span name) => _titleBefore.IsMatch(sentence[..name.Index]);

    /// <summary>Full dates and "Month Year".</summary>
    public IReadOnlyList<Span> Dates(string sentence) => Spans(_date.Matches(sentence));

    public IReadOnlyList<Span> Years(string sentence) => Spans(_year.Matches(sentence));

    /// <summary>Numbers with their units, leaving out years and the parts of a date.</summary>
    public IReadOnlyList<Span> Numbers(string sentence)
    {
        var dates = _partOfDate.Matches(sentence).Concat(_date.Matches(sentence)).ToList();
        var years = Years(sentence);

        return
        [
            .. _number.Matches(sentence)
                .Where(match => !dates.Any(date => match.Index < date.Index + date.Length && date.Index < match.Index + match.Length))
                .Where(match => match.Groups["unit"].Success || !years.Any(year => year.Index == match.Index))
                .Select(match => new Span(match.Index, match.Value)),
        ];
    }

    /// <summary>
    /// A word or two after "the", "a" and the like that aren't common words, and longer words the text repeats.
    /// </summary>
    public IReadOnlyList<string> KeyTerms(string sentence, TextProfile profile)
    {
        var terms = new List<string>();

        foreach (Match match in _keyTerm.Matches(sentence))
        {
            var phrase = Words.Split(match.Groups["term"].Value).TakeWhile(word => !IsFiller(word));
            terms.Add(string.Join(' ', phrase));
        }

        terms.AddRange(TextProfile.WordsOf(sentence).Where(word =>
            word.Length >= _rules.Limits.KeyTermRepeatedMinLength
            && word.All(letter => letter == '-' || char.IsLower(letter))
            && !IsFiller(word)
            && profile.Uses(word) >= _rules.Limits.KeyTermRepeatedMinUses));

        return [.. terms.Where(term => term.Length > 0 && !_common.Contains(term)).Distinct(StringComparer.Ordinal)];
    }

    /// <summary>"Full Name (ABC)", where the initials of the words before the bracket spell ABC.</summary>
    public IReadOnlyList<AcronymPair> Acronyms(string sentence)
    {
        var pairs = new List<AcronymPair>();

        foreach (Match match in BracketedAcronym().Matches(sentence))
        {
            var acronym = match.Groups["short"].Value;
            var capitals = string.Concat(acronym.Where(char.IsUpper));
            var before = Words.Split(sentence[..match.Index]);
            var initials = "";
            var start = before.Length;

            while (start > 0 && initials.Length < capitals.Length)
            {
                var word = before[start - 1];
                if (!char.IsLetter(word[0]) || word[^1] is ',' or ';' or ':')
                {
                    break;
                }

                start--;
                if (!_rules.AcronymConnectors.Contains(word.ToLowerInvariant()))
                {
                    initials = char.ToUpperInvariant(word[0]) + initials;
                }
            }

            if (initials == capitals)
            {
                pairs.Add(new AcronymPair(acronym, string.Join(' ', before[start..])));
            }
        }

        return pairs;
    }

    // Words that are never a key term or part of one.
    private bool IsFiller(string word) => _stopwords.Contains(word) || _numberUnits.Contains(word);

    private static string FirstWordOf(string text)
    {
        var space = text.IndexOf(' ');
        return space < 0 ? text : text[..space];
    }

    private static IReadOnlyList<Span> Spans(MatchCollection matches) =>
        [.. matches.Select(match => new Span(match.Index, match.Value))];

    private static string AnyOf(IEnumerable<string> words) => Patterns.AnyOf(words);

    private static Regex Build(string pattern) => Patterns.Build(pattern);

    [GeneratedRegex(@"\((?<short>\p{Lu}\p{L}{1,9})\)")]
    private static partial Regex BracketedAcronym();

    // The word lists that differ between an English sentence and a Filipino one.
    private sealed record Lists(
        IEnumerable<string> Starters,
        IEnumerable<string> Stopwords,
        IEnumerable<string> CommonWords,
        IReadOnlyList<string> Months,
        IReadOnlyList<string> NumberUnits,
        IReadOnlyList<string> TitleNouns,
        IReadOnlyList<string> NonPersonNameWords,
        IEnumerable<string> DateForms)
    {
        public static Lists Of(EnglishRules rules) => new(
            rules.SentenceStarters,
            // The verbs too, so "a byte consists of" doesn't make a key term of "byte consists".
            rules.Stopwords.Concat(rules.Patterns.EnumerationVerbs
                .Concat(rules.Patterns.DefinitionPhrases)
                .Select(phrase => Words.Split(phrase)[0])),
            rules.CommonWordsStandIn,
            rules.Months,
            rules.NumberUnits,
            rules.TitleNouns,
            rules.NonPersonNameWords,
            []);

        public static Lists Of(FilipinoRules rules, EnglishRules english)
        {
            var also = Of(english);
            return new(
                [.. rules.SentenceStarters, .. also.Starters],
                [.. rules.Stopwords, .. also.Stopwords],
                also.CommonWords,
                [.. rules.Months.Union(also.Months)],
                [.. rules.NumberUnits.Union(also.NumberUnits)],
                [.. rules.TitleNouns.Union(also.TitleNouns)],
                [],
                rules.DateForms.Where(form => form.Contains("{day}", StringComparison.Ordinal)));
        }
    }
}

/// <summary>Something found in a sentence, and where.</summary>
public sealed record Span(int Index, string Text)
{
    public int End => Index + Text.Length;
}
