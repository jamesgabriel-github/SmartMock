using SmartMock.Api.Config;
using SmartMock.Api.Data;

namespace SmartMock.Api.Contracts;

// Each request body has its own class with only the fields its endpoint accepts,
// so anything else in the JSON (such as an id) is ignored.

public sealed class RegisterRequest
{
    public string? DisplayName { get; set; }
    public string? Email { get; set; }
    public string? Password { get; set; }

    /// <summary>yyyy-MM-dd. Read as text, so a wrong value gets its own error code.</summary>
    public string? Birthdate { get; set; }
}

public sealed class LoginRequest
{
    public string? Email { get; set; }
    public string? Password { get; set; }

    /// <summary>True keeps the login after the browser closes.</summary>
    public bool KeepLoggedIn { get; set; }
}

public sealed class PreferencesRequest
{
    /// <summary>en or tl.</summary>
    public string? Language { get; set; }
}

public sealed record PreferencesResponse(string Language);

/// <summary>What the Import a test tab checks in the browser, which reads the photos (docs/06 section 2).</summary>
public sealed record ImportLimits(int MaxPhotos, int MaxOcrPages, int MaxPhotoMb)
{
    public static ImportLimits From(ImportOptions options) =>
        new(options.MaxPhotos, options.MaxOcrPages, options.MaxPhotoMb);
}

/// <summary>The signed-in user. The birthdate isn't sent back; the menu shows the age.</summary>
public sealed record MeResponse(
    Guid Id, string DisplayName, string FirstName, string Email, int Age, string Language, ImportLimits ImportLimits)
{
    public static MeResponse From(AppUser user, DateOnly today, ImportOptions imports) => new(
        user.Id,
        user.DisplayName,
        AppUser.FirstNameOf(user.DisplayName),
        user.Email!,
        Auth.Age.On(user.Birthdate, today),
        user.Language,
        ImportLimits.From(imports));
}
