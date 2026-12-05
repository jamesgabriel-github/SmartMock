using System.Diagnostics;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Import;

/// <summary>The parser runs inside the request over as much text as the box holds, so no text may make it
/// take long.</summary>
public class LongTextTests
{
    private const int MaxTextChars = 100_000;

    public static TheoryData<string> Pieces => new(
        "1. a\n",
        "3. a\n",
        "Key\n",
        "Answer key\n",
        "Sagot:\n",
        "1. What is this?\n",
        "more words\n",
        "a. ",
        "a. b\n",
        "x. a) b) ",
        "1. ",
        "1-5. ",
        "a/",
        "abc / def ",
        "Test I\n",
        "I\n",
        "_",
        " \t");

    [Theory]
    [MemberData(nameof(Pieces))]
    public void A_full_box_of_it_is_read_quickly(string piece)
    {
        var filled = string.Concat(Enumerable.Repeat(piece, MaxTextChars / piece.Length));

        foreach (var text in new[] { filled, "1. Which is it?\n" + filled, "1. Which is it?\nAnswer: " + filled })
        {
            var watch = Stopwatch.StartNew();

            ImportData.Parser.Parse(text, fromPhoto: false, ImportData.MaxQuestions);

            Assert.True(watch.Elapsed < TimeSpan.FromSeconds(5), $"Took {watch.Elapsed.TotalSeconds:0.0}s");
        }
    }
}
