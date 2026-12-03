using System.Buffers.Text;
using System.Security.Cryptography;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Data;

namespace SmartMock.Api.Sharing;

/// <summary>A test someone is taking without an account (docs/06 section 4.5). It lives in memory only and holds
/// nothing about who is taking it.</summary>
/// <param name="attempt">The settings, times and copies of the questions, in the same shape as a saved test, so it's
/// built and graded the same way. It's never added to the database.</param>
public sealed class GuestTest(string id, Attempt attempt, DateTimeOffset expiresAt)
{
    /// <summary>The random id the guest's calls name it by.</summary>
    public string Id { get; } = id;

    public Attempt Attempt { get; } = attempt;

    public DateTimeOffset ExpiresAt { get; } = expiresAt;

    /// <summary>The code it was started with, which has to keep working.</summary>
    public string Code => Attempt.ShareCode!;

    public long BankId => Attempt.BankId!.Value;

    /// <summary>Held while an answer is checked or the test is submitted, so a double tap grades once.</summary>
    public Lock Gate { get; } = new();

    /// <summary>Set, under <see cref="Gate"/>, by the submit that finished it.</summary>
    public bool Submitted { get; set; }
}

/// <summary>
/// The open guest tests, in the memory cache under random ids. A test is over after Guests:TestLifetimeHours by the
/// times of the injected clock; the cache's own expiry just clears old entries.
/// </summary>
public sealed class GuestTestStore(IMemoryCache cache, TimeProvider clock, IOptions<GuestOptions> options)
{
    private const int IdBytes = 16;

    private readonly Lock _gate = new();

    /// <summary>When each open test ends, kept to count them: the cache can't be asked how many it holds.</summary>
    private readonly Dictionary<string, DateTimeOffset> _open = [];

    private sealed record Key(string Id);

    /// <summary>Keeps a new test under a new id, or gives null when too many are open already.</summary>
    /// <param name="attempt">A test just started from a shared bank.</param>
    public GuestTest? Add(Attempt attempt)
    {
        var settings = options.Value;
        var lifetime = TimeSpan.FromHours(settings.TestLifetimeHours);

        lock (_gate)
        {
            var now = clock.GetUtcNow();
            if (_open.Count >= settings.MaxOpenTests) DropEnded(now);
            if (_open.Count >= settings.MaxOpenTests) return null;

            var id = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(IdBytes));
            var test = new GuestTest(id, attempt, now + lifetime);
            _open.Add(id, test.ExpiresAt);
            cache.Set(new Key(id), test, lifetime);
            return test;
        }
    }

    /// <summary>The open test with this id, if it was started with this code.</summary>
    public GuestTest? Find(string id, string code)
    {
        if (cache.Get<GuestTest>(new Key(id)) is not { } test) return null;
        if (clock.GetUtcNow() >= test.ExpiresAt)
        {
            Remove(test);
            return null;
        }

        return test.Code == code ? test : null;
    }

    public void Remove(GuestTest test)
    {
        lock (_gate) Drop(test.Id);
    }

    private void DropEnded(DateTimeOffset now)
    {
        foreach (var id in _open.Where(entry => now >= entry.Value).Select(entry => entry.Key).ToList()) Drop(id);
    }

    private void Drop(string id)
    {
        _open.Remove(id);
        cache.Remove(new Key(id));
    }
}
