using SmartMock.Generation.Detection;
using SmartMock.Generation.Tests.Support;

namespace SmartMock.Generation.Tests.Detection;

internal static class Found
{
    /// <summary>The one candidate the rule makes from the text, checked.</summary>
    public static Candidate One(string text, string rule, string prompt, string answer)
    {
        var candidate = Assert.Single(TestData.Analyze(text).Candidates, candidate => candidate.Rule == rule);

        Assert.Equal(prompt, candidate.Prompt);
        Assert.Equal(answer, candidate.Answer);
        return candidate;
    }
}
