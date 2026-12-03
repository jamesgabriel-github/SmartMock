using Hangfire;
using SmartMock.Api.Config;

namespace SmartMock.Api.Jobs;

/// <summary>The jobs Hangfire runs by the clock. Hangfire itself is set up with generating drafts.</summary>
public static class ScheduledJobs
{
    public const string CleanUp = "clean-up";

    private const int CleanUpHour = 3;

    /// <summary>Whether this app runs background jobs. Tests turn it off and run jobs themselves.</summary>
    public static bool RunsJobs(this IConfiguration configuration) =>
        configuration.GetValue("Jobs:RunServer", true);

    public static IServiceCollection AddScheduledJobs(this IServiceCollection services) =>
        services.AddScoped<CleanUpJob>();

    /// <summary>Notes the schedule in Hangfire's tables, replacing what was there. If the app wasn't running at
    /// the hour, Hangfire runs the job once when it next starts.</summary>
    public static void ScheduleJobs(this IServiceProvider services) =>
        services.GetRequiredService<IRecurringJobManager>().AddOrUpdate<CleanUpJob>(
            CleanUp,
            job => job.RunAsync(CancellationToken.None),
            Cron.Daily(CleanUpHour),
            new RecurringJobOptions { TimeZone = services.GetRequiredService<AppCalendar>().Zone });
}
