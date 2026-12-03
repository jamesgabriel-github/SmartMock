namespace SmartMock.Api.Tests.Support;

/// <summary>A clock that stands still until the test sets or moves it.</summary>
public sealed class SetClock(DateTimeOffset start) : TimeProvider
{
    private DateTimeOffset _now = start.ToUniversalTime();

    public override DateTimeOffset GetUtcNow() => _now;

    public void Set(DateTimeOffset now) => _now = now.ToUniversalTime();

    public void Advance(TimeSpan by) => _now += by;

    /// <summary>A moment in December 2026 by the clock in the Philippines.</summary>
    public static DateTimeOffset Manila(int day, int hour, int minute = 0) =>
        new(2026, 12, day, hour, minute, 0, TimeSpan.FromHours(8));
}
