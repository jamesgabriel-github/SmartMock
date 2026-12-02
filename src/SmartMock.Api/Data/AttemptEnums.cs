namespace SmartMock.Api.Data;

/// <summary>What the student picked at setup.</summary>
public enum TestStyle
{
    MultipleChoice,
    Identification,
}

public enum TestMode
{
    Practice,
    Exam,
}

public enum TestDelivery
{
    Text,
    Voice,
}

/// <summary>How one question runs in a test, decided when the test starts (docs/06 section 4.1).</summary>
public enum RunAs
{
    MultipleChoice,
    Identification,
    Enumeration,
    TrueFalse,
}

/// <summary>How an identification answer was marked right.</summary>
public enum MatchedBy
{
    Exact,
    Alternate,
    Typo,
}
