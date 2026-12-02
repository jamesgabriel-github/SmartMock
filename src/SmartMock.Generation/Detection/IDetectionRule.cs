namespace SmartMock.Generation.Detection;

/// <summary>One way of finding a fact in a sentence.</summary>
public interface IDetectionRule
{
    /// <summary>Adds what it finds, and says whether the sentence matched.</summary>
    bool Detect(SentenceContext sentence, Findings findings);
}
