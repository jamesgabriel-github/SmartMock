using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using SmartMock.Api.Data;

namespace SmartMock.Api.Tests.Support;

/// <summary>
/// The API running against its own throwaway database on the local PostgreSQL. The server and login come from
/// the ConnectionStrings:Default user secret (or the ConnectionStrings__Default environment variable); the
/// database name is replaced, so the smartmock database is never touched.
/// </summary>
public sealed class DatabaseFixture : IAsyncLifetime
{
    private const string DatabasePrefix = "smartmock_test_";

    public WebApplicationFactory<Program> Factory { get; private set; } = null!;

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

        // "Testing" rather than Development, so cookies and redirects behave as they do in production.
        Factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder
            .UseEnvironment("Testing")
            .UseSetting("ConnectionStrings:Default", connection.ConnectionString));

        await using var scope = Factory.Services.CreateAsyncScope();
        await OwnDatabase(scope).MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        await using (var scope = Factory.Services.CreateAsyncScope())
        {
            await OwnDatabase(scope).EnsureDeletedAsync();
        }

        await Factory.DisposeAsync();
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
