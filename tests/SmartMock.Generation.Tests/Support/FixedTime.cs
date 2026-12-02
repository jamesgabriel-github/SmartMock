namespace SmartMock.Generation.Tests.Support;

/// <summary>A clock stopped in the middle of a year.</summary>
internal sealed class FixedTime(int year) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => new(year, 6, 15, 12, 0, 0, TimeSpan.Zero);
}
