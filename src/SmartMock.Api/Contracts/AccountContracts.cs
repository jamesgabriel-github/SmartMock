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

/// <summary>The signed-in user. The birthdate isn't sent back; the menu shows the age.</summary>
public sealed record MeResponse(Guid Id, string DisplayName, string FirstName, string Email, int Age, string Language)
{
    public static MeResponse From(AppUser user, DateOnly today) => new(
        user.Id,
        user.DisplayName,
        user.DisplayName.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)[0],
        user.Email!,
        Auth.Age.On(user.Birthdate, today),
        user.Language);
}
