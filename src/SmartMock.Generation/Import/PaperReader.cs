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

    /// <summary>Another set of choices starts under it, so a question there may have lost its number.</summary>
    public bool LooseChoices { get; set; }

    public List<string> Lines { get; } = [];
}

/// <summary>Finds the parts, the numbered items and their choices (docs/07 sections 3.1 and 3.2).</summary>
internal sealed partial class PaperReader(PaperWords words)
{
    public PaperRead Read(IReadOnlyList<PaperLine> lines)
    {
        var state = new State();
        var numbers = NumbersAhead(lines);
        for (var at = 0; at < lines.Count; at++) Take(state, lines[at], number => numbers.Shows(number, after: at));
        var loose = state.Items.Where(item => item.LooseChoices).Select(item => item.Number);
        return new PaperRead(state.Items, state.Parts, [.. state.Missing.Distinct()], [.. loose.Distinct()]);
    }

    private void Take(State state, PaperLine line, Func<int, bool> shownLater)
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
        else if (NumberedItem(state, text, shownLater) is var (number, rest, before))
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
    private (int Number, string After, string? Before)? NumberedItem(State state, string text, Func<int, bool> shownLater)
    {
        var plain = PlainNumber(text);
        if (plain is var (number, rest) && state.IsNext(number)) return (number, rest, null);

        if (MisreadAsOne(text) is { } first && state.IsNext(1)) return (1, first, null);

        if (AnswerBefore(text) is { } answered && state.IsNext(answered.Number)) return answered;

        // One number may have been misread, such as "4." as "ts,". The one after it carries on, unless the missing
        // number shows up further down: then this is a list inside a question.
        if (plain is var (after, following) && state.SkipsOne(after) && !shownLater(after - 1))
        {
            return (after, following, null);
        }

        return null;
    }

    private static (int Number, string After)? PlainNumber(string text)
    {
        var plain = Question().Match(text);
        return plain.Success ? (Parse(plain.Groups["number"].Value), plain.Groups["rest"].Value.Trim()) : null;
    }

    // Tesseract reads "1." as "l.".
    private static string? MisreadAsOne(string text)
    {
        var misread = MisreadOne().Match(text);
        return misread.Success ? misread.Groups["rest"].Value.Trim() : null;
    }

    // A number with its answer written before it.
    private (int Number, string After, string? Before)? AnswerBefore(string text)
    {
        var answered = AnswerFirst().Match(text);
        if (!answered.Success) return null;

        var written = answered.Groups["before"].Value.Trim();
        // "a. See Chapter 3. Then" is a choice, though "(B) 3." is an answer.
        if (ChoiceSplitter.LetterAtStart(written) is not null && !MarkerAlone().IsMatch(written)) return null;

        var before = written.Trim('_', '(', ')', '[', ']', ' ');
        if (before.Length > 0)
        {
            var parts = before.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length > words.Limits.MaxAnswerBeforeWords || !words.MayEndAnAnswer(parts[^1])) return null;
        }

        var number = Parse(answered.Groups["number"].Value);
        return (number, answered.Groups["rest"].Value.Trim(), before.Length > 0 ? before : null);
    }

    // The number a line would start, whether or not it's the next one.
    private int? NumberShown(string text)
    {
        if (PlainNumber(text) is { } plain) return plain.Number;
        return MisreadAsOne(text) is null ? AnswerBefore(text)?.Number : 1;
    }

    // Gathered once, so looking ahead doesn't read the rest of the paper over again.
    private Numbers NumbersAhead(IReadOnlyList<PaperLine> lines)
    {
        var numbers = new Numbers();
        for (var at = 0; at < lines.Count; at++)
        {
            var text = lines[at].Text;
            if (text.Length == 0) continue;

            if (words.HeaderOf(text) is not null || words.TitleType(text) is not null || words.IsDirections(text))
            {
                numbers.EndStretch(at);
            }
            else if (NumberShown(text) is { } number)
            {
                numbers.Add(number, at);
            }
        }

        return numbers;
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
        if (choices is null && item.Choices.Count > 0) NoteLooseChoices(state, item, line.Text);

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

    // Choices that start over under an item that has its own most likely belong to a question whose number was
    // misread. It takes an "a" and a "b": "A. Santos" alone under a paper isn't a set.
    private static void NoteLooseChoices(State state, PaperItem item, string text)
    {
        // Their letters aren't choices to answer with.
        if (item.Type is PartType.Matching or PartType.Essay) return;

        if (ChoiceSplitter.LetterAtStart(text) is not { } letter)
        {
            if (ChoiceSplitter.SetAfterSentence(text)) item.LooseChoices = true;
        }
        else if (letter is 'a' or 'A')
        {
            if (ChoiceSplitter.Split(text, letter) is { Count: >= 2 }) item.LooseChoices = true;
            else state.LooseFirst = letter;
        }
        else if (state.LooseFirst is { } first && letter == first + 1)
        {
            item.LooseChoices = true;
        }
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

    /// <param name="Items">The numbered items.</param>
    /// <param name="Parts">The number of parts.</param>
    /// <param name="Missing">The numbers passed over, as no line showed them.</param>
    /// <param name="LooseChoicesAfter">The numbers of the items that another set of choices starts under, where
    /// no passed-over number explains it.</param>
    internal sealed record PaperRead(
        IReadOnlyList<PaperItem> Items, int Parts, IReadOnlyList<int> Missing, IReadOnlyList<int> LooseChoicesAfter);

    /// <summary>The lines that show each number, and where a header or directions end a stretch of them.</summary>
    private sealed class Numbers
    {
        private readonly Dictionary<int, List<int>> _lines = [];
        private readonly List<int> _ends = [];

        public void Add(int number, int at)
        {
            if (!_lines.TryGetValue(number, out var lines)) _lines[number] = lines = [];
            lines.Add(at);
        }

        public void EndStretch(int at) => _ends.Add(at);

        /// <summary>Whether a line further down, before the next header or directions, shows the number.</summary>
        public bool Shows(int number, int after) =>
            _lines.TryGetValue(number, out var lines) && Following(lines, after) is { } line
            && line < (Following(_ends, after) ?? int.MaxValue);

        // The first of the lines, which are in order, that comes after this one.
        private static int? Following(List<int> lines, int after)
        {
            var found = lines.BinarySearch(after + 1);
            var index = found < 0 ? ~found : found;
            return index < lines.Count ? lines[index] : null;
        }
    }

    private sealed class State
    {
        private int? _last;
        private int _run = -1;
        private bool _mayRestart;
        private string? _partId;

        public List<PaperItem> Items { get; } = [];

        /// <summary>The numbers that were passed over.</summary>
        public List<int> Missing { get; } = [];

        public int Parts { get; private set; }

        public string Part { get; private set; } = "";

        public PartType? Type { get; set; }

        /// <summary>The items since the last header.</summary>
        public int SinceHeader { get; private set; }

        /// <summary>The item that following lines belong to.</summary>
        public PaperItem? Item { get; private set; }

        public bool AfterBlank { get; set; }

        /// <summary>The "a" or "A" of choices that may be starting over under the item.</summary>
        public char? LooseFirst { get; set; }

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

        /// <summary>The number after the next: two past the last, or 2 where 1 could start.</summary>
        public bool SkipsOne(int number) => number == (_last ?? 0) + 2 || (number == 2 && _mayRestart);

        public PaperItem Add(int number)
        {
            var restarts = _last is null || (number != _last + 1 && number != _last + 2);
            // Passed over: the one before a number two past the last, or the 1 before a start at 2.
            if (restarts ? number == 2 : number == _last + 2) Missing.Add(number - 1);
            // The passed-over number says where to look, so loose choices under the item before needn't.
            if (!restarts && number == _last + 2) Items[^1].LooseChoices = false;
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
            LooseFirst = null;
            SinceHeader++;
            Item = new PaperItem { Number = number, Part = Part, PartId = _partId, Type = Type, Run = _run };
            Items.Add(Item);
            return Item;
        }
    }
}
