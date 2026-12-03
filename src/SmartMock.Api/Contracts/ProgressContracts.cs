namespace SmartMock.Api.Contracts;

/// <summary>The day streak as it stands today.</summary>
public sealed record StreakResponse(int Days, bool StudiedToday);

/// <summary>The questions answered on one day, from the tests finished on it.</summary>
public sealed record DayAnsweredResponse(DateOnly Date, int Answered);

/// <summary>The average percent of the latest tests, and how many that is. The percent is null with none.</summary>
public sealed record RecentAverageResponse(int? Percent, int Tests);

/// <summary>The latest finished test.</summary>
/// <param name="BankId">Null if the bank is gone or isn't the user's own.</param>
public sealed record LastAttemptResponse(
    long AttemptId,
    long? BankId,
    string BankName,
    int Hue,
    DateTime FinishedAt,
    int Percent);

/// <summary>What Home shows about your finished tests (docs/06 section 4.3). Days are calendar days in
/// App:TimeZone.</summary>
/// <param name="Last7Days">Seven days, oldest first and ending today.</param>
public sealed record ProgressResponse(
    DateOnly Today,
    StreakResponse Streak,
    IReadOnlyList<DayAnsweredResponse> Last7Days,
    int AnsweredLast7Days,
    RecentAverageResponse RecentAverage,
    LastAttemptResponse? LastAttempt);
