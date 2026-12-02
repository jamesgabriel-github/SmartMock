namespace SmartMock.Generation.Detection;

/// <summary>For rules that exclude each other: the first one to match ends the search.</summary>
public sealed class FirstMatchingRule(params IDetectionRule[] rules) : IDetectionRule
{
    public bool Detect(SentenceContext sentence, Findings findings) =>
        rules.Any(rule => rule.Detect(sentence, findings));
}
