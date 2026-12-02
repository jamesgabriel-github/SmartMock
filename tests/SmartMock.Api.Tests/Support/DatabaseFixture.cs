using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Npgsql;
using SmartMock.Api.Config;
using SmartMock.Api.Data;
using SmartMock.Api.Sources;
using SmartMock.Api.Sources.Web;

namespace SmartMock.Api.Tests.Support;

/// <summary>
/// The API running against its own throwaway database on the local PostgreSQL. The server and login come from
/// the ConnectionStrings:Default user secret (or the ConnectionStrings__Default environment variable); the
/// database name is replaced, so the smartmock database is never touched.
/// </summary>
public sealed class DatabaseFixture : IAsyncLifetime
{
    private const string DatabasePrefix = "smartmock_test_";

    private readonly string _uploads = Path.Combine(Path.GetTempPath(), DatabasePrefix + Guid.NewGuid().ToString("N"));

    public WebApplicationFactory<Program> Factory { get; private set; } = null!;

    /// <summary>The only internet the API under test can reach.</summary>
    public FakeWeb Web { get; } = new();

    /// <summary>What was queued for the background job, which tests run themselves.</summary>
    public FakeQueue Queue { get; } = new();

    private string _connection = "";

    public async Task InitializeAsync()
    {
        var configured = new ConfigurationBuilder()
            .AddUserSecrets(typeof(Program).Assembly)
            .AddEnvironmentVariables()
            .Build()
            .GetConnectionString("Default")
            ?? throw new InvalidOperationException(
                "The tests need ConnectionStrings:Default. See Getting started in README.md.");

        var connection = new NpgsqlConnectionStringBuilder(configured)
        {
            Database = DatabasePrefix + Guid.NewGuid().ToString("N")[..12],
        };

        _connection = connection.ConnectionString;
        Factory = CreateFactory(runJobs: false);

        await using var scope = Factory.Services.CreateAsyncScope();
        await OwnDatabase(scope).MigrateAsync();
    }

    /// <summary>The API on this fixture's database and pretend internet. With <paramref name="runJobs"/>, Hangfire
    /// runs for real; without it, jobs are only noted in <see cref="Queue"/>.</summary>
    public WebApplicationFactory<Program> CreateFactory(bool runJobs) =>
        // "Testing" rather than Development, so cookies and redirects behave as they do in production.
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder
            .UseEnvironment("Testing")
            .UseSetting("ConnectionStrings:Default", _connection)
            .UseSetting("Jobs:RunServer", runJobs ? "true" : "false")
            .UseSetting("Uploads:TempDirectory", _uploads)
            .ConfigureTestServices(services =>
            {
                services.AddSingleton<IHostResolver>(Web);
                services.AddSingleton(provider => new WebDownloader(
                    Web,
                    provider.GetRequiredService<AddressGuard>(),
                    provider.GetRequiredService<IOptions<UrlImportOptions>>()));
                if (!runJobs) services.AddSingleton<IGenerationQueue>(Queue);
            }));

    public async Task DisposeAsync()
    {
        await using (var scope = Factory.Services.CreateAsyncScope())
        {
            await OwnDatabase(scope).EnsureDeletedAsync();
        }

        await Factory.DisposeAsync();
        if (Directory.Exists(_uploads)) Directory.Delete(_uploads, recursive: true);
    }

    public ApiClient CreateClient() => new(Factory);

    public async Task<T> QueryAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    /// <summary>Refuses to go on unless the app really points at a throwaway database.</summary>
    private static Microsoft.EntityFrameworkCore.Infrastructure.DatabaseFacade OwnDatabase(AsyncServiceScope scope)
    {
        var database = scope.ServiceProvider.GetRequiredService<AppDbContext>().Database;
        var name = database.GetDbConnection().Database;
        return name.StartsWith(DatabasePrefix, StringComparison.Ordinal)
            ? database
            : throw new InvalidOperationException($"The tests won't change or delete the database \"{name}\".");
    }
}

[CollectionDefinition(Name)]
public sealed class DatabaseCollection : ICollectionFixture<DatabaseFixture>
{
    public const string Name = "database";
}
