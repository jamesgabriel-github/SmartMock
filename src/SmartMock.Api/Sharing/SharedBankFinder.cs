using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Data;

namespace SmartMock.Api.Sharing;

/// <summary>What a code led to: the bank, or nothing, or a block on trying any code.</summary>
public sealed record SharedLookup(Bank? Bank, TimeSpan? BlockedFor);

/// <summary>Looks a bank up by its share code, for every share endpoint, with the wrong-code limit.</summary>
public sealed class SharedBankFinder(
    AppDbContext db,
    WrongCodeLimit wrongCodes,
    TimeProvider clock,
    IOptions<SharingOptions> options)
{
    /// <param name="typed">The code from the route.</param>
    /// <param name="caller">Who is asking: see <see cref="Auth.Caller"/>.</param>
    public async Task<SharedLookup> FindAsync(string typed, string caller, CancellationToken cancellationToken)
    {
        // Blocked callers learn nothing, not even from a right code.
        if (wrongCodes.BlockedFor(caller) is { } wait) return new(null, wait);

        // Something that can't be a code never reaches the database, and doesn't count.
        if (ShareCode.Read(typed, options.Value) is not { } code) return new(null, null);

        var now = clock.GetUtcNow();
        var bank = await db.Banks.Shared(now)
            .AsNoTracking()
            .SingleOrDefaultAsync(b => b.ShareCode == code, cancellationToken);

        // Asked again after the lookup, so a burst of calls sent together gets no extra guesses.
        var blocked = bank is null ? wrongCodes.Count(caller) : wrongCodes.BlockedFor(caller);
        return blocked is null ? new(bank, null) : new(null, blocked);
    }

    /// <summary>Whether the code a guest's open test was started with still opens its bank. A block on trying codes
    /// doesn't come into it, but a code that has stopped working counts as a wrong one, like any other.</summary>
    public async Task<bool> StillOpensAsync(
        string code, long bankId, string caller, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var opens = await db.Banks.Shared(now)
            .AnyAsync(b => b.Id == bankId && b.ShareCode == code, cancellationToken);
        if (!opens) wrongCodes.Count(caller);
        return opens;
    }
}
