using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Data;
using SmartMock.Api.Sharing;

namespace SmartMock.Api.Tests;

/// <summary>Reading and making share codes (docs/06 section 4.4).</summary>
public class ShareCodeTests
{
    private static readonly SharingOptions Defaults = new();

    [Theory]
    [InlineData("K7QX4M2P")]
    [InlineData("k7qx-4m2p")]
    [InlineData(" K7QX 4M2P ")]
    [InlineData("K7QX 4M2P")]
    [InlineData("https://host/s/K7QX4M2P")]
    [InlineData("host/s/k7qx-4m2p/")]
    [InlineData("https://host/s/K7QX4M2P?fbclid=IwAR0abc")]
    [InlineData("https://host/s/K7QX4M2P/#top")]
    [InlineData("https:%2F%2Fhost%2Fs%2FK7QX4M2P")]
    public void Finds_the_code_in_what_was_typed_or_pasted(string typed) =>
        Assert.Equal("K7QX4M2P", ShareCode.Read(typed, Defaults));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("K7QX4M2")]
    [InlineData("K7QX4M2PP")]
    [InlineData("K7QX4M20")]
    [InlineData("K7QX4M2O")]
    [InlineData("K7QX4M21")]
    [InlineData("K7QX4M2I")]
    [InlineData("K7QX_4M2P")]
    [InlineData("https://host/s/")]
    [InlineData("https://host/K7QX4M2P")]
    [InlineData("https://host/s/K7QX4M2P/more")]
    // Only a link loses what follows a question mark.
    [InlineData("K7QX4M2P?x=1")]
    public void Anything_else_is_no_code(string? typed) => Assert.Null(ShareCode.Read(typed, Defaults));

    [Fact]
    public void New_codes_are_8_characters_from_the_alphabet_and_differ()
    {
        var maker = new RandomShareCodeMaker(Options.Create(Defaults));

        var codes = Enumerable.Range(0, 500).Select(_ => maker.New()).ToList();

        Assert.All(codes, code => Assert.Equal(code, ShareCode.Read(code, Defaults)));
        Assert.Equal(codes.Count, codes.Distinct().Count());
    }

    [Fact]
    public async Task Something_that_cant_be_a_code_never_reaches_the_database_or_counts()
    {
        // No database answers here, so a query would throw.
        await using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql("Host=127.0.0.1;Port=1;Database=none;Username=none;Timeout=1")
            .UseSnakeCaseNamingConvention()
            .Options);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var options = Options.Create(new SharingOptions { WrongCodeLimit = 1 });
        var limit = new WrongCodeLimit(cache, TimeProvider.System, options, NullLogger<WrongCodeLimit>.Instance);
        var finder = new SharedBankFinder(db, limit, TimeProvider.System, options);

        var found = await finder.FindAsync("K7QX4M20", "user:1", CancellationToken.None);

        Assert.Null(found.Bank);
        Assert.Null(found.BlockedFor);
        Assert.Null(limit.BlockedFor("user:1"));
        await Assert.ThrowsAnyAsync<Exception>(() => finder.FindAsync("K7QX4M2P", "user:1", CancellationToken.None));
    }
}
