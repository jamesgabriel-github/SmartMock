using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace SmartMock.Generation.Import;

/// <summary>A numbered item of the paper, as found, before its answer is matched.</summary>
internal sealed class PaperItem
{
    public required int Number { get; init; }

    /// <summary>The part's header, or empty without one.</summary>
    public required string Part { get; init; }

    public required string? PartId { get; init; }

    public required PartType? Type { get; init; }

    /// <summary>Which stretch of numbering it's in: each restart at 1 begins another.</summary>
    public required int Run { get; init; }

    /// <summary>The answer written before the number, or on a line under the question.</summary>
    public string? Answer { get; set; }

    public StringBuilder Prompt { get; } = new();

    public List<Choice> Choices { get; } = [];

    public bool CapitalLetters { get; set; }

    public List<string> Lines { get; } = [];
}

/// <summary>Finds the parts, the numbered items and their choices (docs/07 sections 3.1 and 3.2).</summary>
internal sealed partial class PaperReader(PaperWords words)
{
    public (IReadOnlyList<PaperItem> Items, int Parts) Read(IEnumerable<PaperLine> lines)
    {
        var state = new State();
        foreach (var line in lines) Take(state, line);
        return (state.Items, state.Parts);
    }

    private void Take(State state, PaperLine line)
    {
        var text = line.Text;
        if (text.Length == 0)
        {
            state.AfterBlank = true;
            return;
        }

        if (words.HeaderOf(text) is { } header)
        {
            state.StartPart(text, header.Id, words.TypeOf(text));
        }
        else if (words.TitleType(text) is { } titled)
        {
            // Under a header that has no questions yet, it only says what kind the part is.
            if (state.Part.Length > 0 && state.SinceHeader == 0) state.Type ??= titled;
            else state.StartPart(text, null, titled);
        }
        else if (words.IsDirections(text))
        {
            state.Directions(words.TypeOf(text));
        }
        else if (state.Item is { } open && words.AnswerOnLine(text) is { } answer)
        {
            // The line under the question wins over what was written before its number.
            if (answer.Length > 0) open.Answer = answer;
            open.Lines.Add(line.Original);
        }
        else if (NumberedItem(state, text) is var (number, rest, before))
        {
            Start(state, number, rest, before, line);
        }
        else if (state.Item is { } item)
        {
            Continue(state, item, line);
        }
        else if (state.Part.Length > 0 && state.SinceHeader == 0)
        {
            // Under a header, whatever comes before the first question is its directions.
            state.Type ??= words.TypeOf(text);
        }

        state.AfterBlank = false;
    }

    // The line's number, what follows it and any answer before it, when it's the next number in order.
    private (int Number, string After, string? Before)? NumberedItem(State state, string text)
    {
        var plain = Question().Match(text);
        if (plain.Success)
        {
            var number = Parse(plain.Groups["number"].Value);
            if (state.IsNext(number)) return (number, plain.Groups["rest"].Value.Trim(), null);
        }

        // Tesseract reads "1." as "l.".
        var misread = MisreadOne().Match(text);
        if (misread.Success && state.IsNext(1)) return (1, misread.Groups["rest"].Value.Trim(), null);

        var answered = AnswerFirst().Match(text);
        if (!answered.Success) return null;

        var next = Parse(answered.Groups["number"].Value);
        if (!state.IsNext(next)) return null;

        var written = answered.Groups["before"].Value.Trim();
        // "a. See Chapter 3. Then" is a choice, though "(B) 3." is an answer.
        if (ChoiceSplitter.LetterAtStart(written) is not null && !MarkerAlone().IsMatch(written)) return null;

        var before = written.Trim('_', '(', ')', '[', ']', ' ');
        if (before.Length > 0)
        {
            var parts = before.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length > words.Limits.MaxAnswerBeforeWords || !words.MayEndAnAnswer(parts[^1])) return null;
        }

        return (next, answered.Groups["rest"].Value.Trim(), before.Length > 0 ? before : null);
    }

    private void Start(State state, int number, string rest, string? before, PaperLine line)
    {
        var item = state.Add(number);
        item.Answer = before;
        item.Lines.Add(line.Original);

        // Choices can follow the question on its own line. A matching item's two columns aren't choices.
        if (item.Type != PartType.Matching && ChoiceSplitter.StartInLine(rest) is var at and > 0)
        {
            var from = rest[at..].TrimStart('*', ' ', '(')[0];
            if (ChoiceSplitter.Split(rest[at..], from) is { Count: >= 2 } choices)
            {
                item.CapitalLetters = char.IsUpper(from);
                item.Choices.AddRange(choices);
                rest = rest[..at];
            }
        }

        item.Prompt.Append(rest.Trim());
    }

    private static void Continue(State state, PaperItem item, PaperLine line)
    {
        var choices = Choices(item, line.Text);
        if (choices is not null)
        {
            item.Choices.AddRange(choices);
        }
        else if (item.Choices.Count == 0)
        {
            item.Prompt.AddLine(line.Text);
        }
        else if (!state.AfterBlank)
        {
            item.Choices[^1].Add(line.Text);
        }
        else
        {
            // After a blank line, text under the choices belongs to nothing.
            return;
        }

        item.Lines.Add(line.Original);
    }

    // The line's choices when it carries on the item's letters.
    private static IReadOnlyList<Choice>? Choices(PaperItem item, string text)
    {
        if (item.Choices.Count > 0)
        {
            var next = (char)((item.CapitalLetters ? 'A' : 'a') + item.Choices.Count);
            return ChoiceSplitter.Split(text, next);
        }

        if (ChoiceSplitter.LetterAtStart(text) is not (('a' or 'A') and var from)) return null;

        item.CapitalLetters = char.IsUpper(from);
        return ChoiceSplitter.Split(text, from);
    }

    private static int Parse(string digits) => int.Parse(digits, NumberStyles.None, CultureInfo.InvariantCulture);

    // "1.", "1)", "(1)", "Q1." or "Q1:", perhaps after a blank. "1.5" isn't one.
    [GeneratedRegex(
        @"^(?:_{2,}\s*)?(?:Q\s*(?<number>\d{1,3})\s*[.):]|\((?<number>\d{1,3})\)|(?<number>\d{1,3})\s*[.)])(?!\d)(?<rest>.*)$",
        RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex Question();

    [GeneratedRegex(@"^(?:_{2,}\s*)?[lI|]\s*[.)]\s+(?<rest>.+)$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex MisreadOne();

    [GeneratedRegex(
        @"^(?<before>\S.{0,80}?)\s+(?:Q\s*)?(?<number>\d{1,3})\s*[.)](?!\d)\s*(?<rest>\S.*)$",
        RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex AnswerFirst();

    [GeneratedRegex(@"^\*?\s*\(?[a-hA-H][.)]$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
    private static partial Regex MarkerAlone();

    private sealed class State
    {
        private int? _last;
        private int _run = -1;
        private bool _mayRestart;
        private string? _partId;

        public List<PaperItem> Items { get; } = [];

        public int Parts { get; private set; }

        public string Part { get; private set; } = "";

        public PartType? Type { get; set; }

        /// <summary>The items since the last header.</summary>
        public int SinceHeader { get; private set; }

        /// <summary>The item that following lines belong to.</summary>
        public PaperItem? Item { get; private set; }

        public bool AfterBlank { get; set; }

        public void StartPart(string header, string? id, PartType? type)
        {
            Part = header;
            _partId = id;
            Type = type;
            SinceHeader = 0;
            _mayRestart = true;
            Item = null;
            Parts++;
        }

        public void Directions(PartType? type)
        {
            // Before the first question they add to what the header says. Further on they start something new.
            Type = SinceHeader == 0 ? Type ?? type : type;
            _mayRestart = true;
            Item = null;
        }

        /// <summary>Numbers run in order: the one after the last, or 1 again after a header or directions
        /// (Gab, 2026-12-04).</summary>
        public bool IsNext(int number) => _last is null ? number == 1 : number == _last + 1 || (number == 1 && _mayRestart);

        public PaperItem Add(int number)
        {
            var restarts = _last is null || number != _last + 1;
            if (restarts)
            {
                _run++;
                // Numbering that starts again under directions alone is a part with no name.
                if (SinceHeader > 0)
                {
                    Part = "";
                    _partId = null;
                }
            }

            _last = number;
            _mayRestart = false;
            SinceHeader++;
            Item = new PaperItem { Number = number, Part = Part, PartId = _partId, Type = Type, Run = _run };
            Items.Add(Item);
            return Item;
        }
    }
}
