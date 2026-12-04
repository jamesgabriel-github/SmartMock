using System.Text;
using System.Text.RegularExpressions;
using SmartMock.Generation.Import;
using UglyToad.PdfPig.Content;

namespace SmartMock.Api.Sources.Reading;

/// <summary>
/// Puts a PDF page's words back into lines (Gab, 2026-12-05). The page is read row by row, so choices set side by
/// side stay on one line, with a wide gap kept as two spaces. It's read as two columns, left then right, only
/// where an empty strip has numbered questions on both sides of it.
/// </summary>
internal static partial class PdfPage
{
    // A gap wider than this many average letters is a wide one.
    private const double WideGapInLetters = 2;

    // Words whose baselines are closer than this share of the letter size are on one row.
    private const double SameRow = 0.5;

    // A number and at least three words, so a line of a key ("1. B") isn't taken for a column's question.
    private const int MinQuestionWords = 4;

    // Caps on the search for columns, so a made-up page can't keep the server busy.
    private const int MaxColumnSplits = 2;
    private const int MaxStrips = 40;

    public static IEnumerable<ImportLine> Lines(IReadOnlyList<Word> words) => InOrder(Rows(words), 0);

    // From the top of the page down, each row's words from the left.
    private static List<List<Segment>> Rows(IReadOnlyList<Word> words)
    {
        var rows = new List<List<Word>>();
        double baseline = 0, size = 0;
        foreach (var word in words.OrderByDescending(Baseline).ThenBy(word => word.BoundingBox.Left))
        {
            if (rows.Count == 0 || baseline - Baseline(word) > Math.Max(size, Size(word)) * SameRow)
            {
                rows.Add([]);
                (baseline, size) = (Baseline(word), Size(word));
            }

            rows[^1].Add(word);
        }

        return rows.Select(Segments).ToList();
    }

    private static double Baseline(Word word) => word.Letters[0].StartBaseLine.Y;

    private static double Size(Word word) => Math.Max(1, word.Letters[0].PointSize);

    // A row's stretches of words, parted by its wide gaps.
    private static List<Segment> Segments(List<Word> row)
    {
        var wide = row.SelectMany(word => word.Letters).Average(letter => letter.BoundingBox.Width) * WideGapInLetters;
        var segments = new List<Segment>();
        foreach (var word in row.OrderBy(word => word.BoundingBox.Left))
        {
            // Word often sets a number or a letter well before its text. They stay together.
            if (segments.Count == 0
                || (word.BoundingBox.Left - segments[^1].Right > wide && !segments[^1].IsMarkerOnly))
            {
                segments.Add(new Segment(word));
            }
            else
            {
                segments[^1].Add(word);
            }
        }

        return segments;
    }

    private static IEnumerable<ImportLine> InOrder(List<List<Segment>> rows, int splits)
    {
        if (splits >= MaxColumnSplits || Columns(rows) is not { } found) return rows.SelectMany(Written);

        var (strip, bands) = found;
        var lines = new List<ImportLine>();
        var done = 0;
        foreach (var (from, to) in bands)
        {
            lines.AddRange(rows[done..from].SelectMany(Written));
            lines.AddRange(InOrder(Side(rows[from..to], segment => segment.Left < strip), splits + 1));
            lines.AddRange(InOrder(Side(rows[from..to], segment => segment.Left >= strip), splits + 1));
            done = to;
        }

        lines.AddRange(rows[done..].SelectMany(Written));
        return lines;
    }

    private static List<List<Segment>> Side(List<List<Segment>> rows, Func<Segment, bool> here) =>
        rows.Select(row => row.Where(here).ToList()).Where(row => row.Count > 0).ToList();

    // Where the page is in two columns: the strip between them, and the runs of rows it divides. Of the places a
    // strip could be, the one with the most numbered questions to its right.
    private static (double Strip, List<(int From, int To)> Bands)? Columns(List<List<Segment>> rows)
    {
        var strips = rows.SelectMany(row => row)
            .Where(segment => segment.IsQuestionStart)
            .Select(segment => Math.Floor(segment.Left) - 1)
            .Distinct()
            .Order()
            .Take(MaxStrips);

        (double, List<(int, int)>)? best = null;
        var most = 0;
        foreach (var strip in strips)
        {
            var bands = new List<(int, int)>();
            var questions = 0;
            for (var at = 0; at < rows.Count; at++)
            {
                if (Crosses(rows[at], strip)) continue;

                var end = at;
                while (end < rows.Count && !Crosses(rows[end], strip)) end++;

                // The columns start at the first numbered question; a heading above them is read across.
                var first = rows.FindIndex(at, end - at, row => row.Any(segment => segment.IsQuestionStart));
                if (first >= 0)
                {
                    var starts = rows[first..end].SelectMany(row => row).Where(segment => segment.IsQuestionStart).ToList();
                    var right = starts.Count(segment => segment.Left >= strip);
                    if (right > 0 && right < starts.Count)
                    {
                        bands.Add((first, end));
                        questions += right;
                    }
                }

                at = end;
            }

            if (questions > most) (best, most) = ((strip, bands), questions);
        }

        return best;
    }

    private static bool Crosses(List<Segment> row, double strip) =>
        row.Any(segment => segment.Left < strip && segment.Right > strip);

    // One line for the row. When choices share a row and only some are bold, each gets a line of its own, so the
    // bold one can be marked.
    private static IEnumerable<ImportLine> Written(List<Segment> row)
    {
        if (row.Count > 1 && row.All(segment => segment.IsChoice)
            && row.Any(segment => segment.IsBold) && !row.All(segment => segment.IsBold))
        {
            return row.Select(segment => new ImportLine(segment.Text, segment.IsBold));
        }

        return [new ImportLine(string.Join("  ", row.Select(segment => segment.Text)), row.All(segment => segment.IsBold))];
    }

    private sealed partial class Segment
    {
        private readonly StringBuilder _text;
        private readonly List<Word> _words;

        public Segment(Word first)
        {
            _words = [first];
            _text = new StringBuilder(first.Text);
            Left = first.BoundingBox.Left;
            Right = first.BoundingBox.Right;
        }

        public double Left { get; }
        public double Right { get; private set; }
        public string Text => _text.ToString();

        /// <summary>Only a number, a letter or a blank so far.</summary>
        public bool IsMarkerOnly => _words.Count == 1 && Marker().IsMatch(_words[0].Text);

        public bool IsQuestionStart => _words.Count >= MinQuestionWords && QuestionStart().IsMatch(Text);

        public bool IsChoice => ChoiceStart().IsMatch(Text);

        // The letter or number before a choice or a question is often left plain, as Word's own numbers are.
        public bool IsBold =>
            _words.Skip(_words.Count > 1 && Marker().IsMatch(_words[0].Text) ? 1 : 0)
                .All(word => word.Letters.All(LetterIsBold));

        public void Add(Word word)
        {
            _text.Append(' ').Append(word.Text);
            _words.Add(word);
            Right = Math.Max(Right, word.BoundingBox.Right);
        }

        private static bool LetterIsBold(Letter letter) =>
            letter.FontName?.Contains("Bold", StringComparison.OrdinalIgnoreCase) == true
            || letter.FontDetails?.IsBold == true;

        [GeneratedRegex(@"^(_+|\*?\(?(Q?\d{1,3}|[a-hA-H])[.):])$", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
        private static partial Regex Marker();

        // "1. What is", "_____ 2) The sun", "(3) Water boils".
        [GeneratedRegex(@"^(_+\s*)?\(?(Q\s?)?\d{1,3}\s?[.):]\s", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
        private static partial Regex QuestionStart();

        [GeneratedRegex(@"^\*?\s?\(?[a-hA-H][.)]\s", RegexOptions.CultureInvariant, matchTimeoutMilliseconds: 2000)]
        private static partial Regex ChoiceStart();
    }
}
