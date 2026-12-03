using SmartMock.Api.Config;

namespace SmartMock.Api.Sharing;

public static class SharingServices
{
    public static IServiceCollection AddSharing(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<SharingOptions>(configuration.GetSection(SharingOptions.Section));
        services.Configure<GuestOptions>(configuration.GetSection(GuestOptions.Section));
        services.AddMemoryCache();
        services.AddSingleton<GuestTestStore>();
        services.AddSingleton<IShareCodeMaker, RandomShareCodeMaker>();
        services.AddSingleton<WrongCodeLimit>();
        return services.AddScoped<SharedBankFinder>();
    }
}
