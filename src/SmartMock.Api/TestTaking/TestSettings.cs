using SmartMock.Api.Contracts;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;

namespace SmartMock.Api.TestTaking;

/// <summary>The settings of a test, checked.</summary>
public sealed record TestSettings(
    TestStyle Style, TestMode Mode, int Count, bool Shuffle, int? TimerMinutes, TestDelivery Delivery)
{
    private static readonly int[] Timers = [5, 10, 15, 30, 60];

    /// <summary>The settings, or the codes for the fields that are wrong.</summary>
    /// <param name="readyCount">The bank's Ready questions: the most a test can have.</param>
    public static (TestSettings? Settings, Dictionary<string, string[]> Errors) Read(TestSettingsInput input, int readyCount)
    {
        var errors = new Dictionary<string, string[]>();

        var style = EnumText.Parse<TestStyle>(input.Style);
        if (style is null) errors["style"] = [ErrorCodes.StyleInvalid];

        var mode = EnumText.Parse<TestMode>(input.Mode);
        if (mode is null) errors["mode"] = [ErrorCodes.ModeInvalid];

        var delivery = EnumText.Parse<TestDelivery>(input.Delivery);
        if (delivery is null) errors["delivery"] = [ErrorCodes.DeliveryInvalid];

        if (input.Count is not { } count || count < 1 || count > readyCount) errors["count"] = [ErrorCodes.CountInvalid];

        if (input.TimerMinutes is { } minutes && !Timers.Contains(minutes))
        {
            errors["timerMinutes"] = [ErrorCodes.TimerInvalid];
        }

        return errors.Count > 0
            ? (null, errors)
            : (new TestSettings(style!.Value, mode!.Value, input.Count!.Value, input.Shuffle, input.TimerMinutes, delivery!.Value), errors);
    }
}
