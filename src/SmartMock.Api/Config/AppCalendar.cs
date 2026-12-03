using Microsoft.Extensions.Options;

namespace SmartMock.Api.Config;

/// <summary>Calendar days in App:TimeZone, from the injected clock so tests can fake it.</summary>
public sealed class AppCalendar(TimeProvider clock, IOptions<AppOptions> options)
{
    public TimeZoneInfo Zone { get; } = TimeZoneInfo.FindSystemTimeZoneById(options.Value.TimeZone);

    public DateOnly Today() => DayOf(clock.GetUtcNow());

    /// <summary>The calendar day a moment falls on in that time zone.</summary>
    public DateOnly DayOf(DateTimeOffset at) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(at, Zone).DateTime);
}
