using Hangfire;
using Hangfire.PostgreSql;
using Microsoft.Extensions.Options;
using SmartMock.Api.Config;
using SmartMock.Api.Jobs;
using SmartMock.Api.Sources.Web;
using SmartMock.Generation;
using SmartMock.Generation.Import;
using SmartMock.Generation.Rules;

namespace SmartMock.Api.Sources;

/// <summary>Everything the draft tabs need: the generator, the test paper parser, the readers and Hangfire.</summary>
public static class SourceServices
{
    // The page asks every second. Hangfire's own default would leave a job waiting up to 15.
    private static readonly TimeSpan QueueCheck = TimeSpan.FromSeconds(1);

    public static IServiceCollection AddSourceGeneration(this IServiceCollection services, IConfiguration configuration)
    {
        var rules = BasicModeRules.Load();
        services.AddSingleton(rules);
        services.AddSingleton<IQuestionGenerator, RuleBasedQuestionGenerator>();
        services.AddSingleton(ImportRules.Load());
        services.AddSingleton<TestPaperParser>();
        services.AddOptions<ImportOptions>()
            .Bind(configuration.GetSection(ImportOptions.Section))
            .Validate(import => import.MaxQuestions >= 1, "Import:MaxQuestions must be at least 1.")
            .ValidateOnStart();

        services.Configure<UploadsOptions>(configuration.GetSection(UploadsOptions.Section));
        services.Configure<UrlImportOptions>(configuration.GetSection(UrlImportOptions.Section));
        services.AddOptions<GenerationOptions>()
            .Bind(configuration.GetSection(GenerationOptions.Section))
            .Validate(
                generation => generation.QuestionsPerRun >= 1
                    && generation.QuestionsPerRun <= rules.Scoring.MaxQuestionCount,
                $"Generation:QuestionsPerRun must be 1 to {rules.Scoring.MaxQuestionCount}.")
            .ValidateOnStart();

        services.AddSingleton<IHostResolver, DnsHostResolver>();
        services.AddSingleton<AddressGuard>();
        services.AddSingleton(provider => new WebDownloader(
            WebDownloader.PublicOnlyHandler(provider.GetRequiredService<AddressGuard>()),
            provider.GetRequiredService<AddressGuard>(),
            provider.GetRequiredService<IOptions<UrlImportOptions>>()));
        services.AddSingleton<UploadStore>();

        services.AddHangfire((provider, hangfire) => hangfire
            .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
            .UseSimpleAssemblyNameTypeSerializer()
            .UseRecommendedSerializerSettings()
            // Hangfire keeps its tables in the hangfire schema of the same database.
            .UsePostgreSqlStorage(
                postgres => postgres.UseNpgsqlConnection(
                    provider.GetRequiredService<IConfiguration>().GetConnectionString("Default")),
                new PostgreSqlStorageOptions { QueuePollInterval = QueueCheck }));

        if (configuration.RunsJobs()) services.AddHangfireServer();

        services.AddScoped<IGenerationQueue, HangfireGenerationQueue>();
        services.AddScoped<GenerateFromSourceJob>();
        return services;
    }
}
