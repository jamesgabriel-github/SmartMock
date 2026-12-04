using System.Text.Json;

namespace SmartMock.Api.Data;

public enum QuestionFormat
{
    Objective,
    Enumeration,
    TrueFalse,
}

public enum QuestionStatus
{
    Draft,
    Ready,
}

public enum QuestionOrigin
{
    Manual,
    Basic,
    Imported,
}

/// <summary>Enums are strings written as docs/06 writes them (objective, trueFalse), both in the database
/// and in JSON.</summary>
public static class EnumText
{
    public static string Of<T>(T value) where T : struct, Enum => JsonNamingPolicy.CamelCase.ConvertName(value.ToString());

    /// <summary>The value written exactly like this, or null. Other spellings and numbers don't count.</summary>
    public static T? Parse<T>(string? text) where T : struct, Enum
    {
        foreach (var value in Enum.GetValues<T>())
        {
            if (Of(value) == text) return value;
        }

        return null;
    }

    /// <summary>For a check constraint: 'objective', 'enumeration', 'trueFalse'.</summary>
    public static string SqlList<T>() where T : struct, Enum =>
        string.Join(", ", Enum.GetValues<T>().Select(value => $"'{Of(value)}'"));
}
