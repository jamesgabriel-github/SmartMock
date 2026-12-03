using Microsoft.AspNetCore.Identity;

namespace SmartMock.Api.Data;

/// <summary>The users table (docs/06 section 3). The email is also the user name.</summary>
public class AppUser : IdentityUser<Guid>
{
    public const int DisplayNameMaxLength = 60;
    public const string DefaultLanguage = "en";

    /// <summary>The app languages: English and Tagalog.</summary>
    public static readonly IReadOnlyList<string> Languages = [DefaultLanguage, "tl"];

    public string DisplayName { get; set; } = "";

    public DateOnly Birthdate { get; set; }

    /// <summary>The app language: en or tl.</summary>
    public string Language { get; set; } = DefaultLanguage;

    public DateTimeOffset CreatedAt { get; set; }

    /// <summary>The first word of a display name: what greets the user, and all that people with a share code
    /// see of an owner's name.</summary>
    public static string FirstNameOf(string displayName) =>
        displayName.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)[0];
}
