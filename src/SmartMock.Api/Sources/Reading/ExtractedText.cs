namespace SmartMock.Api.Sources.Reading;

/// <summary>Text pulled out of a source, before cleaning.</summary>
/// <param name="CutShort">The reader stopped early, because there was far more than SmartMock will use.</param>
public sealed record ExtractedText(string Text, bool CutShort = false);
