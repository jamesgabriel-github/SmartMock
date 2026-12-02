using System.Net;
using System.Net.Sockets;

namespace SmartMock.Api.Sources.Web;

/// <summary>Whether an IP address is on the public internet. SmartMock downloads from no other kind, so a web
/// address can't be used to reach this computer, its network or a cloud host's internal services.</summary>
public static class PublicAddress
{
    private static readonly IPNetwork[] NotPublicV4 = Networks(
        "0.0.0.0/8",         // "this network"
        "10.0.0.0/8",        // private
        "100.64.0.0/10",     // shared by providers
        "127.0.0.0/8",       // this computer
        "168.63.129.16/32",  // Azure's internal service
        "169.254.0.0/16",    // link-local, including cloud metadata
        "172.16.0.0/12",     // private
        "192.0.0.0/24",      // protocol assignments
        "192.0.2.0/24",      // documentation
        "192.88.99.0/24",    // 6to4 relays
        "192.168.0.0/16",    // private
        "198.18.0.0/15",     // benchmarking
        "198.51.100.0/24",   // documentation
        "203.0.113.0/24",    // documentation
        "224.0.0.0/4",       // multicast
        "240.0.0.0/4");      // reserved, and the broadcast address

    // For IPv6 it's the other way round: only global unicast is public, less these parts of it. That leaves
    // out ::1, ::, link-local, unique local and multicast addresses without listing them.
    private static readonly IPNetwork GlobalUnicastV6 = IPNetwork.Parse("2000::/3");

    private static readonly IPNetwork[] NotPublicV6 = Networks(
        "2001::/23",         // protocol assignments, including Teredo
        "2001:db8::/32",     // documentation
        "2002::/16",         // 6to4, which carries an IPv4 address inside
        "3fff::/20");        // documentation

    public static bool IsPublic(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();

        return address.AddressFamily switch
        {
            AddressFamily.InterNetwork => !NotPublicV4.Any(network => network.Contains(address)),
            AddressFamily.InterNetworkV6 =>
                GlobalUnicastV6.Contains(address) && !NotPublicV6.Any(network => network.Contains(address)),
            _ => false,
        };
    }

    private static IPNetwork[] Networks(params string[] ranges) => [.. ranges.Select(range => IPNetwork.Parse(range))];
}
