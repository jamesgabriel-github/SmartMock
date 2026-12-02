namespace SmartMock.Generation.Terms;

/// <summary>What sort of thing an answer is. Wrong options are picked from the same sort.</summary>
public enum AnswerKind
{
    /// <summary>An ordinary term, such as "chlorophyll".</summary>
    Term,

    /// <summary>The name of a place, group or event.</summary>
    Name,
    Person,
    Title,
    Year,
    Date,
    Number,
    AcronymMeaning,

    /// <summary>The items of an enumeration.</summary>
    List,
}
