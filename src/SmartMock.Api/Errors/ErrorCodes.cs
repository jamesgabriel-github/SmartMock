namespace SmartMock.Api.Errors;

/// <summary>Codes from docs/06 section 8. Add each one with the endpoint that first returns it.</summary>
public static class ErrorCodes
{
    public const string ValidationFailed = "validation_failed";
    public const string NotFound = "not_found";
    public const string AntiforgeryFailed = "antiforgery_failed";
    public const string RateLimited = "rate_limited";
    public const string ServerError = "server_error";

    public const string EmailInvalid = "email_invalid";
    public const string EmailTaken = "email_taken";
    public const string PasswordTooShort = "password_too_short";
    public const string NameRequired = "name_required";
    public const string NameTooLong = "name_too_long";
    public const string BirthdateRequired = "birthdate_required";
    public const string BirthdateInvalid = "birthdate_invalid";
    public const string TooYoung = "too_young";
    public const string LoginFailed = "login_failed";
    public const string LockedOut = "locked_out";
    public const string LanguageInvalid = "language_invalid";

    public const string BankNameRequired = "bank_name_required";
    public const string BankNameTooLong = "bank_name_too_long";
    public const string FormatInvalid = "format_invalid";
    public const string PromptRequired = "prompt_required";
    public const string PromptTooLong = "prompt_too_long";
    public const string AnswerRequired = "answer_required";
    public const string ItemsTooFew = "items_too_few";
    public const string TrueFalseRequired = "true_false_required";
    public const string TooManyWrongOptions = "too_many_wrong_options";
    public const string WrongOptionMatchesAnswer = "wrong_option_matches_answer";
    public const string StatusInvalid = "status_invalid";
    public const string NoQuestionsPicked = "no_questions_picked";
    public const string TooManyQuestionsPicked = "too_many_questions_picked";

    public const string TextTooShort = "text_too_short";
    public const string UrlInvalid = "url_invalid";
    public const string UrlScheme = "url_scheme";
    public const string UrlPrivate = "url_private";
    public const string UrlUnreachable = "url_unreachable";
    public const string UrlTooLarge = "url_too_large";
    public const string UrlUnsupportedType = "url_unsupported_type";
    public const string FileMissing = "file_missing";
    public const string FileType = "file_type";
    public const string FileTooLarge = "file_too_large";
    public const string FileUnreadable = "file_unreadable";
    public const string NoTextFound = "no_text_found";
    public const string NoQuestions = "no_questions";
    public const string GenerationFailed = "generation_failed";
    public const string SourceNotDone = "source_not_done";
    public const string NoDraftsPicked = "no_drafts_picked";
    public const string DraftsAlreadySaved = "drafts_already_saved";

    public const string TextTooLong = "text_too_long";
    public const string NoQuestionsFound = "no_questions_found";
    public const string AnswerNeeded = "answer_needed";

    public const string NoReadyQuestions = "no_ready_questions";
    public const string CountInvalid = "count_invalid";
    public const string TimerInvalid = "timer_invalid";
    public const string StyleInvalid = "style_invalid";
    public const string ModeInvalid = "mode_invalid";
    public const string DeliveryInvalid = "delivery_invalid";
    public const string PositionInvalid = "position_invalid";
    public const string AnswerEmpty = "answer_empty";
    public const string NotPractice = "not_practice";
    public const string AlreadyChecked = "already_checked";
    public const string TimeUp = "time_up";
    public const string AlreadyFinished = "already_finished";
    public const string NotFinished = "not_finished";

    public const string ShareNoReady = "share_no_ready";
    public const string ShareNotFound = "share_not_found";
    public const string ShareOff = "share_off";
    public const string ShareTriesUsed = "share_tries_used";
    public const string CopyOwnBank = "copy_own_bank";
    public const string VoiceNeedsAccount = "voice_needs_account";
    public const string GuestsBusy = "guests_busy";
    public const string GuestTestNotFound = "guest_test_not_found";
}
