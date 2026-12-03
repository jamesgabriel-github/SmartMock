using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;

namespace SmartMock.Api.Sharing;

/// <summary>
/// The wrong-code limit (docs/06 section 4.4): after too many codes that matched nothing, a caller is blocked for
/// a while. Counted in memory only, by the times of the injected clock; the cache's own expiry just clears old
/// entries. The log never says who was blocked.
/// </summary>
public sealed class WrongCodeLimit(
    IMemoryCache cache,
    TimeProvider clock,
    IOptions<SharingOptions> options,
    ILogger<WrongCodeLimit> logger)
{
    private readonly Lock _gate = new();

    private sealed record Entry(int Count, DateTimeOffset WindowStart, DateTimeOffset? BlockedUntil);

    private sealed record Key(string Caller);

    /// <summary>How much longer the caller is blocked, or null if they aren't.</summary>
    public TimeSpan? BlockedFor(string caller)
    {
        lock (_gate) return Remaining(Read(caller), clock.GetUtcNow());
    }

    /// <summary>Counts one wrong code. If the caller is blocked already, by calls that ran alongside this one,
    /// it gives the time left, and the answer must not say whether the code was wrong.</summary>
    public TimeSpan? Count(string caller)
    {
        var settings = options.Value;
        var window = TimeSpan.FromMinutes(settings.WrongCodeWindowMinutes);
        var block = TimeSpan.FromMinutes(settings.WrongCodeBlockMinutes);

        lock (_gate)
        {
            var now = clock.GetUtcNow();
            var entry = Read(caller);
            if (Remaining(entry, now) is { } left) return left;

            // A block that's over, or a window that is, starts the count afresh.
            if (entry is null || entry.BlockedUntil is not null || now - entry.WindowStart >= window)
            {
                entry = new Entry(0, now, null);
            }

            entry = entry with { Count = entry.Count + 1 };
            if (entry.Count >= settings.WrongCodeLimit)
            {
                entry = entry with { BlockedUntil = now + block };
                logger.LogWarning("A share-code block started after {Count} wrong codes.", entry.Count);
            }

            cache.Set(new Key(caller), entry, window + block);
            return null;
        }
    }

    private Entry? Read(string caller) => cache.Get<Entry>(new Key(caller));

    private static TimeSpan? Remaining(Entry? entry, DateTimeOffset now) =>
        entry?.BlockedUntil is { } until && until > now ? until - now : null;
}
