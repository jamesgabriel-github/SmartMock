using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace SmartMock.Api.Data;

/// <summary>Stores an enum as the text docs/06 uses for it.</summary>
public sealed class EnumTextConverter<T>() : ValueConverter<T, string>(value => EnumText.Of(value), text => FromColumn(text))
    where T : struct, Enum
{
    private static T FromColumn(string text) =>
        EnumText.Parse<T>(text) ?? throw new InvalidOperationException($"\"{text}\" isn't a {typeof(T).Name}.");
}
