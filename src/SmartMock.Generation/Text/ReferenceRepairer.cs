using System.Text.RegularExpressions;
using SmartMock.Generation.Rules;

namespace SmartMock.Generation.Text;

/// <summary>
/// Makes a sentence that points back stand on its own: "It" or "Ito" becomes the term defined earlier,
/// "He", "She" or "Siya" the person, and, in English, "this treaty" the treaty named in the sentence before.
/// </summary>
public sealed class ReferenceRepairer
{
    private readonly LanguageRules _rules;
    private readonly decimal _pronounPenalty;
    private readonly Func<string, string> _asPerson;
    private readonly Regex _replaceable;
    private readonly Regex? _demonstrative;
    private readonly Regex _cannotStandAlone;

    public ReferenceRepairer(EnglishRules rules, ScorePenalties penalties)
        : this(rules, penalties, person => person)
    {
        _demonstrative = Patterns.Build($@"(?<!\p{{L}})(?i:{Patterns.AnyOf(rules.Demonstratives)})\s+(?<noun>\p{{Ll}}+)(?![\p{{L}}\-])");
    }

    /// <summary>"Siya" becomes "Si" and the name. "kasunduang ito" is left as it is.</summary>
    public ReferenceRepairer(FilipinoRules rules, ScorePenalties penalties)
        : this(rules, penalties, person => rules.Templates.PersonSubject.Replace("{person}", person, StringComparison.Ordinal))
    {
    }

    private ReferenceRepairer(LanguageRules rules, ScorePenalties penalties, Func<string, string> asPerson)
    {
        _rules = rules;
        _pronounPenalty = penalties.PronounReplaced;
        _asPerson = asPerson;

        var pronouns = rules.Pronouns.ReplaceWithTopic.Concat(rules.Pronouns.ReplaceWithPerson);
        _replaceable = Patterns.Build($@"^(?:{Patterns.AnyOf(pronouns)})(?!\p{{L}})");
        _cannotStandAlone = Patterns.Build($@"^(?:{Patterns.AnyOf(rules.Pronouns.Skip)})(?!\p{{L}})");
    }

    public RepairResult Repair(string sentence, ReferenceMemory memory)
    {
        var notes = new List<string>();
        var penalty = 1m;

        if (_replaceable.Match(sentence) is { Success: true } pronoun)
        {
            var meaning = _rules.Pronouns.ReplaceWithTopic.Contains(pronoun.Value) ? memory.Topic
                : memory.Person is { } person ? _asPerson(person)
                : null;
            var rest = sentence[pronoun.Length..];

            // "It's" can't be swapped for a term as it stands.
            if (meaning is null || !rest.StartsWith(' '))
            {
                return RepairResult.CannotStandAlone;
            }

            sentence = meaning + rest;
            penalty *= _pronounPenalty;
            notes.Add($"'{pronoun.Value}' -> '{meaning}'");
        }

        if (_demonstrative is not null)
        {
            sentence = ResolveDemonstratives(_demonstrative, sentence, memory.PreviousNames, notes);
        }

        return _cannotStandAlone.IsMatch(sentence)
            ? RepairResult.CannotStandAlone
            : new RepairResult(sentence, notes, penalty, PointsBack: false);
    }

    private static string ResolveDemonstratives(
        Regex demonstrative, string sentence, IReadOnlyList<string> previousNames, List<string> notes)
    {
        var resolved = new List<string>();

        // From the end, so the earlier positions stay right.
        foreach (var match in demonstrative.Matches(sentence).Reverse())
        {
            var noun = Words.Capitalize(match.Groups["noun"].Value);
            var name = previousNames.FirstOrDefault(candidate => Words.Split(candidate).Contains(noun));
            if (name is null)
            {
                continue;
            }

            var replacement = $"the {name}";
            resolved.Insert(0, $"'{match.Value}' -> '{replacement}'");

            if (match.Index == Words.FirstLetter(sentence))
            {
                replacement = Words.Capitalize(replacement);
            }

            sentence = sentence[..match.Index] + replacement + sentence[(match.Index + match.Length)..];
        }

        notes.AddRange(resolved);
        return sentence;
    }
}

/// <summary>What earlier sentences said, for the words that point back to them.</summary>
public sealed class ReferenceMemory
{
    /// <summary>The last term a sentence defined, as it would open a sentence.</summary>
    public string? Topic { get; set; }

    /// <summary>The last person whose name opened a sentence.</summary>
    public string? Person { get; set; }

    /// <summary>The names in the sentence just before.</summary>
    public IReadOnlyList<string> PreviousNames { get; set; } = [];
}

public sealed record RepairResult(string Sentence, IReadOnlyList<string> Notes, decimal Penalty, bool PointsBack)
{
    public static RepairResult CannotStandAlone { get; } = new("", [], 1m, PointsBack: true);
}
