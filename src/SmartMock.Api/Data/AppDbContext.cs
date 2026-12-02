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

    protected override void ConfigureConventions(ModelConfigurationBuilder configuration)
    {
        base.ConfigureConventions(configuration);
        configuration.Properties<QuestionFormat>().HaveConversion<EnumTextConverter<QuestionFormat>>();
        configuration.Properties<QuestionStatus>().HaveConversion<EnumTextConverter<QuestionStatus>>();
        configuration.Properties<QuestionOrigin>().HaveConversion<EnumTextConverter<QuestionOrigin>>();
        configuration.Properties<SourceKind>().HaveConversion<EnumTextConverter<SourceKind>>();
        configuration.Properties<SourceState>().HaveConversion<EnumTextConverter<SourceState>>();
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
                table.HasCheckConstraint("ck_sources_kind", $"kind in ({EnumText.SqlList<SourceKind>()})");
                table.HasCheckConstraint("ck_sources_status", $"status in ({EnumText.SqlList<SourceState>()})");
            });
            source.Property(s => s.Label).IsRequired();
            source.Property(s => s.TextTruncated).HasDefaultValue(false);
            source.Property(s => s.Result).HasColumnType("jsonb");
            source.HasOne(s => s.Bank).WithMany().HasForeignKey(s => s.BankId).OnDelete(DeleteBehavior.Cascade);
            source.HasOne(s => s.User).WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
            source.HasIndex(s => s.BankId);
            source.HasIndex(s => s.UserId);
        });
    }
}
