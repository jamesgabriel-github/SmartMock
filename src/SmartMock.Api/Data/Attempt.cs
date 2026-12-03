namespace SmartMock.Api.Data;

/// <summary>The attempts table (docs/06 section 3): one test a signed-in user started. Read a user's attempts
/// through <see cref="Ownership"/>.</summary>
public class Attempt
{
    public long Id { get; set; }

    public Guid UserId { get; set; }

    public AppUser User { get; set; } = null!;

    /// <summary>Null once the bank is deleted. For a test from a shared bank, the owner's bank.</summary>
    public long? BankId { get; set; }

    public Bank? Bank { get; set; }

    /// <summary>The code used, for a test from a shared bank (Milestone 10).</summary>
    public string? ShareCode { get; set; }

    /// <summary>A copy taken at start, so results still read well after a rename or delete.</summary>
    public string BankName { get; set; } = "";

    /// <summary>A copy taken at start.</summary>
    public short Hue { get; set; }

    public TestStyle Style { get; set; }

    public TestMode Mode { get; set; }

    public TestDelivery Delivery { get; set; }

    public int QuestionCount { get; set; }

    public bool Shuffle { get; set; }

    public int? TimerMinutes { get; set; }

    public DateTimeOffset StartedAt { get; set; }

    /// <summary>StartedAt plus the timer.</summary>
    public DateTimeOffset? DeadlineAt { get; set; }

    /// <summary>Null while unfinished. Unfinished attempts never appear in Results or progress.</summary>
    public DateTimeOffset? FinishedAt { get; set; }

    public bool TimedOut { get; set; }

    /// <summary>The sum of the questions' scores.</summary>
    public decimal? Score { get; set; }

    public int? Percent { get; set; }

    /// <summary>Practice only: the longest run of fully right checks, filled by submit. Null for Exam, and for
    /// tests finished before the counter was built.</summary>
    public int? BestRun { get; set; }

    public List<AttemptAnswer> Answers { get; set; } = [];
}
