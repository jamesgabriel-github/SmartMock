using Hangfire;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartMock.Api.Auth;
using SmartMock.Api.Config;
using SmartMock.Api.Data;
using SmartMock.Api.Errors;
using SmartMock.Api.Jobs;
using SmartMock.Api.Sharing;
using SmartMock.Api.Sources;
using SmartMock.Api.TestTaking;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<AppOptions>(builder.Configuration.GetSection(AppOptions.Section));
builder.Services.Configure<TestOptions>(builder.Configuration.GetSection(TestOptions.Section));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<AppCalendar>();

// The connection string comes from user secrets locally and environment variables in production. Never log it.
builder.Services.AddDbContext<AppDbContext>((services, options) => options
    .UseNpgsql(services.GetRequiredService<IConfiguration>().GetConnectionString("Default")
        ?? throw new InvalidOperationException("ConnectionStrings:Default isn't set. See Getting started in README.md."))
    .UseSnakeCaseNamingConvention());

builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
builder.Services.AddAuthorization();
builder.Services
    .AddIdentityCore<AppUser>(options =>
    {
        options.Password.RequiredLength = RegistrationValidator.PasswordMinLength;
        options.Password.RequireDigit = false;
        options.Password.RequireLowercase = false;
        options.Password.RequireUppercase = false;
        options.Password.RequireNonAlphanumeric = false;
        options.User.RequireUniqueEmail = true;
        // The email is the user name, and emails may hold characters Identity's default list leaves out.
        options.User.AllowedUserNameCharacters = "";
    })
    .AddEntityFrameworkStores<AppDbContext>()
    .AddSignInManager();

// Cookies are always Secure, except on a developer's computer, where Vite and the API talk plain HTTP.
var cookieSecurity = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;

builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Cookie.SecurePolicy = cookieSecurity;
    // How long "Keep me logged in" lasts. It renews while the app is used.
    options.ExpireTimeSpan = TimeSpan.FromDays(14);
    options.SlidingExpiration = true;
    // An API answers 401 or 403; it never redirects. Set one by one, to keep Identity's own cookie events.
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };
});

builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-XSRF-TOKEN";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Cookie.SecurePolicy = cookieSecurity;
});

builder.Services.AddSourceGeneration(builder.Configuration);
// Grading reads the basic mode rules registered just above.
builder.Services.AddSingleton<SpellingSwaps>();
builder.Services.AddScheduledJobs();
builder.Services.AddSharing(builder.Configuration);
builder.Services.AddRateLimitPolicies(builder.Configuration);

builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = ApiProblems.AddDefaultCode);

// WithViews only because the antiforgery filter lives there; the app has no views.
builder.Services
    .AddControllersWithViews(options =>
    {
        options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute());
        options.Filters.Add(new AntiforgeryProblemFilter()); // an instance, so its Order counts
    })
    .ConfigureApiBehaviorOptions(options =>
        // A body that can't be read. The framework's messages are display text, so they aren't sent.
        options.InvalidModelStateResponseFactory = context =>
            ApiProblems.ValidationFailed(context.HttpContext, new Dictionary<string, string[]>()));

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

// In production wwwroot holds the React build. In development Vite serves React and proxies /api here.
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();
// After sign-in is known, so signed-in users are counted by account.
app.UseRateLimiter();

// Hangfire's own pages, at /hangfire, on a developer's computer only.
if (app.Environment.IsDevelopment())
{
    app.UseHangfireDashboard();
}

// Every controller needs a signed-in user unless it says [AllowAnonymous].
app.MapControllers().RequireAuthorization();

// An unknown API path is a 404, never the React page.
app.MapFallback("/api/{**path}", () => Results.Problem(
    statusCode: StatusCodes.Status404NotFound,
    extensions: new Dictionary<string, object?> { ["code"] = ErrorCodes.NotFound }));

// Any other path without a file extension is a React route.
app.MapFallbackToFile("index.html");

// Only where jobs run: the schedule is written to the database.
if (app.Configuration.RunsJobs()) app.Services.ScheduleJobs();

app.Run();
