using System.Globalization;
using System.Text.RegularExpressions;
using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;

namespace SmartMock.Api.Auth;

/// <summary>The sign-up fields, trimmed (except the password) and checked.</summary>
public sealed record Registration(string DisplayName, string Email, string Password, DateOnly Birthdate);

public static partial class RegistrationValidator
{
    public const int PasswordMinLength = 8;
    private const int EmailMaxLength = 256;
    private const int OldestAge = 120;

    [GeneratedRegex(@"^\S+@\S+\.\S+$")]
    private static partial Regex EmailPattern();

    /// <summary>Returns the registration, or the errors as field name to codes.</summary>
    public static (Registration? Value, Dictionary<string, string[]> Errors) Check(
        RegisterRequest request, DateOnly today, int minAge)
    {
        var name = request.DisplayName?.Trim() ?? "";
        var email = request.Email?.Trim() ?? "";
        var password = request.Password ?? "";
        var errors = new Dictionary<string, string[]>();

        if (name.Length == 0) errors["displayName"] = [ErrorCodes.NameRequired];
        else if (name.Length > AppUser.DisplayNameMaxLength) errors["displayName"] = [ErrorCodes.NameTooLong];

        if (email.Length > EmailMaxLength || !EmailPattern().IsMatch(email)) errors["email"] = [ErrorCodes.EmailInvalid];

        // Identity also refuses a password that's only spaces.
        if (password.Length < PasswordMinLength || string.IsNullOrWhiteSpace(password))
        {
            errors["password"] = [ErrorCodes.PasswordTooShort];
        }

        var birthdate = CheckBirthdate(request.Birthdate?.Trim() ?? "", today, minAge, out var birthdateError);
        if (birthdateError is not null) errors["birthdate"] = [birthdateError];

        return errors.Count > 0 ? (null, errors) : (new Registration(name, email, password, birthdate), errors);
    }

    private static DateOnly CheckBirthdate(string text, DateOnly today, int minAge, out string? error)
    {
        error = null;
        if (text.Length == 0)
        {
            error = ErrorCodes.BirthdateRequired;
            return default;
        }

        if (!DateOnly.TryParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var birthdate)
            || birthdate > today
            || Age.On(birthdate, today) > OldestAge)
        {
            error = ErrorCodes.BirthdateInvalid;
            return default;
        }

        if (Age.On(birthdate, today) < minAge) error = ErrorCodes.TooYoung;
        return birthdate;
    }
}
