using System.Text.RegularExpressions;
using SmartMock.Generation.Text;

namespace SmartMock.Generation.Import;

/// <summary>Turns a numbered item and its key entry into a question, or says why it's skipped
/// (docs/07 sections 3.4 to 3.6).</summary>
internal sealed partial class QuestionBuilder(PaperWords words, LanguageDetector languages)
{
    private const string Blank = "_____";
    private const int MaxWrongOptions = 3;
    private const int MinItems = 2;

    public (PaperQuestion? Question, PaperSkip? Skip) Build(PaperItem item, KeyEntry? entry, bool fromPhoto)
    {
        var excerpt = string.Join('\n', item.Lines);
        (PaperQuestion?, PaperSkip?) Skip(string reason) =>
            (null, new PaperSkip { Number = item.Number, Part = item.Part, Reason = reason, Excerpt = excerpt });

        if (item.Type == PartType.Matching) return Skip(SkipReasons.Matching);
        if (item.Type == PartType.Essay) return Skip(SkipReasons.Essay);

        var prompt = Blanks().Replace(Spaces().Replace(item.Prompt.ToString(), " "), Blank).Trim();
        if (prompt.Length == 0) return Skip(SkipReasons.NoPrompt);
        if (prompt.Length > words.Limits.MaxPromptChars) return Skip(SkipReasons.TooLong);

        var (choices, marked) = Unmark(item.Choices);
        var fromKey = Resolve(entry?.Answer, choices, AnswerSources.Key, entry?.AllLines);
        var fromLine = Resolve(item.Answer, choices, AnswerSources.Inline, item.Answer);
        var fromMark = marked is { } index ? new Resolved(AnswerSources.Marked, Choice: index) : null;
        // The key wins, and so does what's written beside the question over a mark.
        var given = fromKey ?? fromLine ?? fromMark;

        var flags = new List<string>();
        if (fromKey is not null
            && new[] { fromLine, fromMark }.Any(other => other is not null && Meaning(other, choices) != Meaning(fromKey, choices)))
        {
            flags.Add(ImportFlags.KeyConflict);
        }

        var format = QuestionFormat.Objective;
        var answer = "";
        List<string> accepted = [], wrong = [], dropped = [], items = [];

        var truthChoices = AreTrueAndFalse(choices);
        if (choices.Count > 0 && !truthChoices)
        {
            if (given?.Choice is { } chosen)
            {
                answer = choices[chosen];
                wrong = [.. choices.Where((_, at) => at != chosen)];
            }
            else
            {
                answer = given?.Text ?? "";
                wrong = [.. choices];
                if (given is not null) flags.Add(ImportFlags.AnswerNotInChoices);
            }

            wrong.RemoveAll(option => option.Length == 0);
            if (wrong.Count > MaxWrongOptions)
            {
                dropped = wrong[MaxWrongOptions..];
                wrong = wrong[..MaxWrongOptions];
                if (answer.Length > 0) flags.Add(ImportFlags.ExtraWrongOptions);
            }

            if (choices.Any(words.RefersToChoices)) flags.Add(ImportFlags.RefersToChoices);
        }
        else if (truthChoices
            || item.Type == PartType.TrueFalse
            // With nothing else to go by, "True 2. The Sun is a star." says what it is.
            || (item.Type is null && !prompt.Contains(Blank, StringComparison.Ordinal)
                && given?.Text is { } said && words.Truth(said, marksToo: false) is not null))
        {
            format = QuestionFormat.TrueFalse;
            var written = given?.Choice is { } chosen ? choices[chosen] : given?.Text;
            answer = written is null ? "" : words.Truth(written, marksToo: true) ?? "";
        }
        else if (item.Type == PartType.Enumeration)
        {
            format = QuestionFormat.Enumeration;
            items = [.. ItemSeparator().Split(given?.Lines ?? "").Select(piece => piece.Trim()).Where(piece => piece.Length > 0)];
            if (given is not null && items.Count < MinItems) return Skip(SkipReasons.EnumerationTooFew);
            answer = string.Join("; ", items);
        }
        else if (given?.Text is { } text)
        {
            var ways = words.Alternates(text);
            answer = ways[0];
            accepted = [.. ways.Skip(1).Where(way => Compared(way) != Compared(answer)).Distinct()];
        }

        if (answer.Length == 0) flags.Insert(0, ImportFlags.NoAnswer);
        if (words.MentionsPicture(prompt)) flags.Add(ImportFlags.MentionsPicture);
        if (fromPhoto) flags.Add(ImportFlags.FromPhoto);

        return (new PaperQuestion
        {
            Number = item.Number,
            Part = item.Part,
            Format = format,
            Prompt = prompt,
            Answer = answer,
            AcceptedAnswers = accepted,
            WrongOptions = wrong,
            DroppedOptions = dropped,
            Items = items,
            Language = languages.Detect(prompt),
            AnswerFrom = answer.Length > 0 ? given!.Source : null,
            Flags = flags,
            Excerpt = excerpt,
        }, null);
    }

    // The choices without their marks, and which one was marked. Two marked choices say nothing.
    private (List<string> Choices, int? Marked) Unmark(IReadOnlyList<Choice> written)
    {
        var choices = new List<string>(written.Count);
        var marked = new List<int>();
        foreach (var choice in written)
        {
            var text = choice.Text;
            var mark = choice.Starred;
            if (text.StartsWith('*') || text.EndsWith('*'))
            {
                text = text.Trim('*', ' ');
                mark = true;
            }

            foreach (var suffix in words.MarkedSuffixes)
            {
                if (!text.EndsWith(suffix, StringComparison.OrdinalIgnoreCase)) continue;

                text = text[..^suffix.Length].Trim();
                mark = true;
            }

            if (mark) marked.Add(choices.Count);
            choices.Add(text);
        }

        return (choices, marked.Count == 1 ? marked[0] : null);
    }

    // What a written answer points to: one of the choices, a letter there's no choice for, or its own text.
    private static Resolved? Resolve(string? written, List<string> choices, string source, string? lines)
    {
        var value = written?.Trim() ?? "";
        if (value.Length == 0) return null;
        if (choices.Count == 0) return new Resolved(source, Text: value, Lines: lines);

        var letter = LetterOnly().Match(value);
        if (letter.Success)
        {
            var at = IndexOf(letter);
            return at < choices.Count
                ? new Resolved(source, Choice: at)
                : new Resolved(source, MissingLetter: char.ToLowerInvariant(letter.Groups["letter"].Value[0]));
        }

        var same = choices.FindIndex(choice => Compared(choice) == Compared(value));
        if (same >= 0) return new Resolved(source, Choice: same);

        // "b. Jupiter".
        var both = LetterAndText().Match(value);
        if (both.Success && IndexOf(both) is var named && named < choices.Count
            && Compared(choices[named]) == Compared(both.Groups["text"].Value))
        {
            return new Resolved(source, Choice: named);
        }

        return new Resolved(source, Text: value, Lines: lines);
    }

    private static int IndexOf(Match letter) => char.ToLowerInvariant(letter.Groups["letter"].Value[0]) - 'a';

    // Two answers agree when they come to the same thing.
    private string Meaning(Resolved answer, List<string> choices)
    {
        if (answer.MissingLetter is { } letter) return $"letter {letter}";

        var text = answer.Choice is { } at ? choices[at] : answer.Text!;
        return words.Truth(text, marksToo: true) ?? Compared(words.Alternates(text)[0]);
    }

    private bool AreTrueAndFalse(List<string> choices) =>
        choices.Count == 2
        && words.Truth(choices[0], marksToo: true) is { } first
        && words.Truth(choices[1], marksToo: true) is { } second
        && first != second;

    // Compared as grading does: capitals, accents, extra spaces and one final period don't count.
    private static string Compared(string text)
    {
        var folded = AnswerFold.Fold(text);
        return folded.Length > 1 && folded[^1] == '.' ? folded[..^1].TrimEnd() : folded;
    }

    private sealed record Resolved(
        string Source, int? Choice = null, string? Text = null, char? MissingLetter = null, string? Lines = null);

    [GeneratedRegex(@"\s+", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex Spaces();

    [GeneratedRegex("_{2,}", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex Blanks();

    [GeneratedRegex(@"^\(?(?<letter>[a-hA-H])\)?\.?$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex LetterOnly();

    [GeneratedRegex(@"^\(?(?<letter>[a-hA-H])[.)]\s+(?<text>.+)$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex LetterAndText();

    // A comma inside a number, as in "20,000,000", doesn't separate.
    [GeneratedRegex(@"[;\n]|(?<!\d),|,(?!\d{3}(?!\d))", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex ItemSeparator();
}
