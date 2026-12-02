using Microsoft.Extensions.Options;

namespace SmartMock.Api.Config;

/// <summary>Calendar days in App:TimeZone, from the injected clock so tests can fake it.</summary>
public sealed class AppCalendar(TimeProvider clock, IOptions<AppOptions> options)
{
    private readonly TimeZoneInfo _zone = TimeZoneInfo.FindSystemTimeZoneById(options.Value.TimeZone);

    public DateOnly Today() => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), _zone).DateTime);
}
