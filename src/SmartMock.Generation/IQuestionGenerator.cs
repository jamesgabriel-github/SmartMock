namespace SmartMock.Generation;

/// <summary>Turns text into draft questions. Basic mode (rules) and the later AI modes share this.</summary>
public interface IQuestionGenerator
{
    Task<GenerationResult> GenerateAsync(GenerationRequest request, CancellationToken cancellationToken = default);
}
