using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace SmartMock.Api.Data;

/// <summary>Identity without roles, which version 1 doesn't have.</summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityUserContext<AppUser, Guid>(options)
{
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
    }
}
