using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace SmartMock.Api.Data;

/// <summary>Identity without roles, which version 1 doesn't have.</summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityUserContext<AppUser, Guid>(options)
{
    public DbSet<Bank> Banks => Set<Bank>();

    public DbSet<Question> Questions => Set<Question>();

    public DbSet<Source> Sources => Set<Source>();

    public DbSet<Attempt> Attempts => Set<Attempt>();

    public DbSet<AttemptAnswer> AttemptAnswers => Set<AttemptAnswer>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configuration)
    {
        base.ConfigureConventions(configuration);
        configuration.Properties<QuestionFormat>().HaveConversion<EnumTextConverter<QuestionFormat>>();
        configuration.Properties<QuestionStatus>().HaveConversion<EnumTextConverter<QuestionStatus>>();
        configuration.Properties<QuestionOrigin>().HaveConversion<EnumTextConverter<QuestionOrigin>>();
        configuration.Properties<SourcePurpose>().HaveConversion<EnumTextConverter<SourcePurpose>>();
        configuration.Properties<SourceKind>().HaveConversion<EnumTextConverter<SourceKind>>();
        configuration.Properties<SourceState>().HaveConversion<EnumTextConverter<SourceState>>();
        configuration.Properties<TestStyle>().HaveConversion<EnumTextConverter<TestStyle>>();
        configuration.Properties<TestMode>().HaveConversion<EnumTextConverter<TestMode>>();
        configuration.Properties<TestDelivery>().HaveConversion<EnumTextConverter<TestDelivery>>();
        configuration.Properties<RunAs>().HaveConversion<EnumTextConverter<RunAs>>();
        configuration.Properties<MatchedBy>().HaveConversion<EnumTextConverter<MatchedBy>>();
    }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<AppUser>(user =>
        {
            user.ToTable("users", table =>
            {
                table.HasCheckConstraint(
                    "ck_users_display_name",
                    $"char_length(display_name) between 1 and {AppUser.DisplayNameMaxLength}");
                table.HasCheckConstraint("ck_users_language", "language in ('en', 'tl')");
            });
            user.Property(u => u.DisplayName).IsRequired();
            user.Property(u => u.Language).IsRequired().HasDefaultValue(AppUser.DefaultLanguage);
            user.HasIndex(u => u.NormalizedUserName).HasDatabaseName("ix_users_normalized_user_name").IsUnique();
            user.HasIndex(u => u.NormalizedEmail).HasDatabaseName("ix_users_normalized_email").IsUnique();
        });

        // Identity names its tables AspNet..., so name them here.
        builder.Entity<IdentityUserClaim<Guid>>().ToTable("user_claims");
        builder.Entity<IdentityUserLogin<Guid>>().ToTable("user_logins");
        builder.Entity<IdentityUserToken<Guid>>().ToTable("user_tokens");

        builder.Entity<Bank>(bank =>
        {
            bank.ToTable("banks", table =>
            {
                table.HasCheckConstraint("ck_banks_name", $"char_length(name) between 1 and {Bank.NameMaxLength}");
                table.HasCheckConstraint("ck_banks_hue", $"hue between 0 and {Bank.HueCount - 1}");
            });
            bank.Property(b => b.Name).IsRequired();
            bank.Property(b => b.CopiesCount).HasDefaultValue(0);
            bank.HasOne(b => b.User).WithMany().HasForeignKey(b => b.UserId).OnDelete(DeleteBehavior.Cascade);
            bank.HasIndex(b => b.UserId);
            bank.HasIndex(b => b.ShareCode).IsUnique().HasFilter("share_code is not null");
        });

        builder.Entity<Question>(question =>
        {
            question.ToTable("questions", table =>
            {
                table.HasCheckConstraint("ck_questions_format", $"format in ({EnumText.SqlList<QuestionFormat>()})");
                table.HasCheckConstraint("ck_questions_status", $"status in ({EnumText.SqlList<QuestionStatus>()})");
                table.HasCheckConstraint("ck_questions_origin", $"origin in ({EnumText.SqlList<QuestionOrigin>()})");
                table.HasCheckConstraint(
                    "ck_questions_prompt",
                    $"char_length(prompt) between 1 and {Question.PromptMaxLength}");
                table.HasCheckConstraint("ck_questions_language", "language in ('en', 'fil')");
            });
            question.Property(q => q.Prompt).IsRequired();
            question.Property(q => q.Answer).IsRequired();
            question.Property(q => q.Items).IsRequired().HasDefaultValueSql("'{}'");
            question.Property(q => q.WrongOptions).IsRequired().HasDefaultValueSql("'{}'");
            question.Property(q => q.AcceptedAnswers).IsRequired().HasDefaultValueSql("'{}'");
            question.Property(q => q.ImportFlags).IsRequired().HasDefaultValueSql("'{}'");
            question.Property(q => q.DroppedOptions).IsRequired().HasDefaultValueSql("'{}'");
            question.Property(q => q.CheckExplanation).HasDefaultValue(false);
            question.Property(q => q.Score).HasPrecision(3, 2);
            question.HasOne(q => q.Bank).WithMany(b => b.Questions).HasForeignKey(q => q.BankId)
                .OnDelete(DeleteBehavior.Cascade);
            question.HasIndex(q => new { q.BankId, q.Status });
            question.HasOne(q => q.Source).WithMany().HasForeignKey(q => q.SourceId).OnDelete(DeleteBehavior.SetNull);
        });

        builder.Entity<Source>(source =>
        {
            source.ToTable("sources", table =>
            {
                table.HasCheckConstraint("ck_sources_purpose", $"purpose in ({EnumText.SqlList<SourcePurpose>()})");
                table.HasCheckConstraint("ck_sources_kind", $"kind in ({EnumText.SqlList<SourceKind>()})");
                table.HasCheckConstraint("ck_sources_status", $"status in ({EnumText.SqlList<SourceState>()})");
            });
            source.Property(s => s.Purpose).HasDefaultValue(SourcePurpose.Generate);
            source.Property(s => s.Label).IsRequired();
            source.Property(s => s.TextTruncated).HasDefaultValue(false);
            source.Property(s => s.Result).HasColumnType("jsonb");
            source.HasOne(s => s.Bank).WithMany().HasForeignKey(s => s.BankId).OnDelete(DeleteBehavior.Cascade);
            source.HasOne(s => s.User).WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            source.HasIndex(s => s.BankId);
            source.HasIndex(s => s.UserId);
        });

        builder.Entity<Attempt>(attempt =>
        {
            attempt.ToTable("attempts", table =>
            {
                table.HasCheckConstraint("ck_attempts_style", $"style in ({EnumText.SqlList<TestStyle>()})");
                table.HasCheckConstraint("ck_attempts_mode", $"mode in ({EnumText.SqlList<TestMode>()})");
                table.HasCheckConstraint("ck_attempts_delivery", $"delivery in ({EnumText.SqlList<TestDelivery>()})");
                table.HasCheckConstraint("ck_attempts_hue", $"hue between 0 and {Bank.HueCount - 1}");
            });
            attempt.Property(a => a.BankName).IsRequired();
            attempt.Property(a => a.TimedOut).HasDefaultValue(false);
            attempt.Property(a => a.Score).HasPrecision(6, 2);
            attempt.HasOne(a => a.User).WithMany().HasForeignKey(a => a.UserId).OnDelete(DeleteBehavior.Cascade);
            // A result outlives its bank.
            attempt.HasOne(a => a.Bank).WithMany().HasForeignKey(a => a.BankId).OnDelete(DeleteBehavior.SetNull);
            attempt.HasIndex(a => new { a.UserId, a.FinishedAt });
        });

        builder.Entity<AttemptAnswer>(answer =>
        {
            answer.ToTable("attempt_answers", table =>
            {
                table.HasCheckConstraint("ck_attempt_answers_run_as", $"run_as in ({EnumText.SqlList<RunAs>()})");
                table.HasCheckConstraint("ck_attempt_answers_matched_by", $"matched_by in ({EnumText.SqlList<MatchedBy>()})");
            });
            answer.Property(a => a.Prompt).IsRequired();
            answer.Property(a => a.Answer).IsRequired();
            answer.Property(a => a.Items).IsRequired().HasDefaultValueSql("'{}'");
            answer.Property(a => a.AcceptedAnswers).IsRequired().HasDefaultValueSql("'{}'");
            answer.Property(a => a.Choices).IsRequired().HasDefaultValueSql("'{}'");
            answer.Property(a => a.Score).HasPrecision(4, 2);
            answer.HasOne(a => a.Attempt).WithMany(a => a.Answers).HasForeignKey(a => a.AttemptId)
                .OnDelete(DeleteBehavior.Cascade);
            answer.HasOne(a => a.Question).WithMany().HasForeignKey(a => a.QuestionId).OnDelete(DeleteBehavior.SetNull);
            answer.HasIndex(a => new { a.AttemptId, a.Position }).IsUnique();
        });
    }
}
