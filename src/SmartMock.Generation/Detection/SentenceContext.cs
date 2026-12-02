using SmartMock.Generation.Terms;

namespace SmartMock.Generation.Detection;

/// <summary>One sentence, ready for the rules: repaired, and without its final stop.</summary>
public sealed record SentenceContext(
    int Index,
    string Text,
    decimal Penalty,
    TextProfile Profile,
    IReadOnlyList<NameMention> Names)
{
    public bool IsPerson(string term) =>
        Names.Any(name => name.Kind == AnswerKind.Person && name.Span.Text == term);

    /// <summary>What sort of answer a term that was defined or listed is.</summary>
    public AnswerKind KindOf(string term)
    {
        if (!Profile.IsProper(term))
        {
            return AnswerKind.Term;
        }

        return IsPerson(term) ? AnswerKind.Person : AnswerKind.Name;
    }
}

/// <summary>A name in a sentence. <paramref name="Kind"/> is Name, Person or Title.</summary>
public sealed record NameMention(Span Span, AnswerKind Kind, bool IsWhoSubject);
