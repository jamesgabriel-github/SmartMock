using SmartMock.Generation.Terms;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Detection;

/// <summary>What the rules have found so far across the text.</summary>
public sealed class Findings
{
    private readonly List<Candidate> _candidates = [];
    private readonly Dictionary<string, string> _topics = [];

    public IReadOnlyList<Candidate> Candidates => _candidates;

    public TermPool Pool { get; } = new();

    /// <summary>
    /// The term the latest defining sentence in this language defined, as it would open a sentence.
    /// </summary>
    public string? TopicIn(string language) => _topics.GetValueOrDefault(language);

    public void Add(
        SentenceContext sentence,
        string rule,
        decimal weight,
        AnswerKind kind,
        string prompt,
        string answer,
        IReadOnlyList<string>? items = null,
        Blanked? blank = null)
    {
        // No giveaways: the question mustn't show the answer.
        if ((items ?? [answer]).Any(part => Words.IndexOfWhole(prompt, part) >= 0))
        {
            return;
        }

        _candidates.Add(new Candidate
        {
            SentenceIndex = sentence.Index,
            Language = sentence.Language,
            Rule = rule,
            Kind = kind,
            Prompt = prompt,
            Answer = answer,
            Items = items,
            Score = Score.Round(weight * sentence.Penalty),
            Blank = blank,
        });
    }

    /// <summary>A fill-in-the-blank: the sentence with these words of it blanked out.</summary>
    /// <param name="answer">The answer, if it isn't written exactly as in the sentence.</param>
    public void AddBlank(
        SentenceContext sentence, string rule, decimal weight, AnswerKind kind, Span words, string? answer = null) =>
        Add(
            sentence, rule, weight, kind, sentence.Builder.Blank(sentence.Text, words), answer ?? words.Text,
            blank: new Blanked(words.Index, words.Text));

    /// <summary>A term found by a defining or list rule, which makes the best wrong options.</summary>
    public void AddStrongTerm(SentenceContext sentence, string term)
    {
        var kind = sentence.KindOf(term);
        Pool.AddStrong(kind, kind == AnswerKind.Term ? term.ToLowerInvariant() : term);
    }

    /// <summary>Remembers a defined term, so a later "It" or "Ito" can stand for it.</summary>
    public void Define(SentenceContext sentence, bool hadArticle, string term) =>
        _topics[sentence.Language] = sentence.Builder.AsTopic(hadArticle, term);
}

public static class Score
{
    public static decimal Round(decimal score) => Math.Round(score, 2, MidpointRounding.AwayFromZero);
}
