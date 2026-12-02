namespace SmartMock.Api.Auth;

public static class Age
{
    /// <summary>Whole years from the birthdate to the given day. Someone born on 29 February
    /// has their birthday on 28 February in other years.</summary>
    public static int On(DateOnly birthdate, DateOnly day)
    {
        var years = day.Year - birthdate.Year;
        return birthdate.AddYears(years) > day ? years - 1 : years;
    }
}
